'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision mediump float;
in vec2 v_uv;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_time;
out vec4 outColor;

void main() {
  vec2 aspect = vec2(u_resolution.x / max(u_resolution.y, 1.0), 1.0);
  vec2 uv = v_uv * aspect;
  vec2 mouse = u_mouse * aspect;

  // Restrained clinical halftone dot lattice (26px-equivalent grid)
  float cellScale = 28.0;
  vec2 gridUv = fract(uv * cellScale) - 0.5;
  vec2 cellId = floor(uv * cellScale);

  // Subtle slow contour drift across cell lattice
  float phase = dot(cellId, vec2(0.27, 0.43)) + u_time * 0.42;
  float drift = 0.5 + 0.5 * sin(phase);

  // Gentle pointer-reactive illumination falloff
  float distToMouse = length(uv - mouse);
  float pointerGlow = exp(-distToMouse * 3.1) * 0.65;

  float dotRadius = 0.09 + 0.04 * drift + 0.05 * pointerGlow;
  float dist = length(gridUv);
  float dotMask = 1.0 - smoothstep(dotRadius - 0.03, dotRadius + 0.03, dist);

  // Palette colors: Clinical Teal (#2DD4BF) & Azure (#5EA6EC) on Graphite (#0A0D11)
  vec3 teal = vec3(0.176, 0.831, 0.749);
  vec3 azure = vec3(0.369, 0.651, 0.925);
  vec3 tint = mix(azure, teal, 0.35 + 0.45 * drift);

  float alpha = dotMask * (0.045 + 0.055 * drift + 0.06 * pointerGlow);
  alpha = clamp(alpha, 0.0, 0.16);

  outColor = vec4(tint, alpha);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) {
    return null;
  }
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AmbientClinicalField(): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackGridRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || reducedMotion) {
      return undefined;
    }

    const canvas = canvasRef.current;
    const fallbackGrid = fallbackGridRef.current;
    if (!canvas) {
      return undefined;
    }

    const activateFallback = (): void => {
      canvas.style.display = 'none';
      if (fallbackGrid) {
        fallbackGrid.style.opacity = '1';
      }
    };

    const handleContextError = (): void => {
      activateFallback();
    };
    canvas.addEventListener('webglcontextcreationerror', handleContextError);

    let gl: WebGL2RenderingContext | null = null;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
      });
    } catch {
      gl = null;
    }

    if (!gl) {
      activateFallback();
      canvas.removeEventListener(
        'webglcontextcreationerror',
        handleContextError
      );
      return undefined;
    }

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vert || !frag) {
      if (vert) gl.deleteShader(vert);
      if (frag) gl.deleteShader(frag);
      activateFallback();
      canvas.removeEventListener(
        'webglcontextcreationerror',
        handleContextError
      );
      return undefined;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      activateFallback();
      canvas.removeEventListener(
        'webglcontextcreationerror',
        handleContextError
      );
      return undefined;
    }

    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      activateFallback();
      canvas.removeEventListener(
        'webglcontextcreationerror',
        handleContextError
      );
      return undefined;
    }

    if (fallbackGrid) {
      fallbackGrid.style.opacity = '0';
    }
    canvas.style.display = 'block';

    const quadBuffer = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const positionLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    const resolutionLoc = gl.getUniformLocation(program, 'u_resolution');
    const mouseLoc = gl.getUniformLocation(program, 'u_mouse');
    const timeLoc = gl.getUniformLocation(program, 'u_time');

    const mousePos = { x: 0.72, y: 0.78 };
    let rafId = 0;
    let isVisible = !document.hidden;
    const startTime = performance.now();

    const resize = (): void => {
      if (!gl || !canvas) {
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.floor(window.innerWidth * dpr));
      const height = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    const handlePointerMove = (e: PointerEvent): void => {
      if (window.innerWidth > 0 && window.innerHeight > 0) {
        mousePos.x = e.clientX / window.innerWidth;
        mousePos.y = 1 - e.clientY / window.innerHeight;
      }
    };

    const renderFrame = (now: number): void => {
      if (!isVisible || !gl) {
        return;
      }
      const elapsedSec = (now - startTime) * 0.001;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      if (resolutionLoc) {
        gl.uniform2f(resolutionLoc, canvas.width, canvas.height);
      }
      if (mouseLoc) {
        gl.uniform2f(mouseLoc, mousePos.x, mousePos.y);
      }
      if (timeLoc) {
        gl.uniform1f(timeLoc, elapsedSec);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const handleVisibilityChange = (): void => {
      isVisible = !document.hidden;
      if (isVisible) {
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (isVisible) {
      rafId = window.requestAnimationFrame(renderFrame);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener(
        'webglcontextcreationerror',
        handleContextError
      );

      if (gl) {
        if (quadBuffer) gl.deleteBuffer(quadBuffer);
        if (vao) gl.deleteVertexArray(vao);
        gl.deleteProgram(program);
        gl.deleteShader(vert);
        gl.deleteShader(frag);
      }
    };
  }, [reducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Subtle CSS ambient radial wash */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 80% 12%, rgba(45, 212, 191, 0.075), transparent 44%), radial-gradient(circle at 18% 82%, rgba(94, 166, 236, 0.065), transparent 46%)',
        }}
      />

      {/* CSS dot-grid fallback for WebGL failure or prefers-reduced-motion */}
      <div
        ref={fallbackGridRef}
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: reducedMotion ? 1 : 0,
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(94, 166, 236, 0.14) 1px, transparent 0)',
          backgroundSize: '26px 26px',
        }}
      />

      {!reducedMotion ? (
        <canvas
          ref={canvasRef}
          className="block h-full w-full opacity-90"
        />
      ) : null}
    </div>
  );
}
