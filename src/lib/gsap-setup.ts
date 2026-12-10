'use client';

import type { RefObject } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { Flip } from 'gsap/Flip';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, ScrollTrigger, Flip, DrawSVGPlugin);
}

export const CLINICAL_EASE = 'power2.out' as const;

export const CLINICAL_DURATION = {
  fast: 0.2,
  base: 0.35,
  reveal: 0.45,
} as const;

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: no-preference)' as const;

export function withMotionPreference(
  callback: (context: gsap.Context) => void
): gsap.MatchMedia {
  const mm = gsap.matchMedia();
  mm.add(REDUCED_MOTION_QUERY, callback);
  return mm;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useScrollReveal(
  containerRef: RefObject<HTMLElement | null>,
  selector = '[data-scroll-reveal]'
): void {
  useGSAP(
    () => {
      const mm = withMotionPreference(() => {
        const root = containerRef.current;
        if (!root) {
          return;
        }
        const targets = root.matches(selector)
          ? [root]
          : Array.from(root.querySelectorAll<HTMLElement>(selector));

        for (const target of targets) {
          gsap.from(target, {
            opacity: 0,
            y: 12,
            duration: CLINICAL_DURATION.reveal,
            ease: CLINICAL_EASE,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: target,
              start: 'top 88%',
              once: true,
            },
          });
        }
      });
      return () => mm.revert();
    },
    { scope: containerRef }
  );
}

export { gsap, useGSAP, ScrollTrigger, Flip, DrawSVGPlugin };
