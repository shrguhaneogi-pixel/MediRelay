'use client';

import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { Flip } from 'gsap/Flip';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, Flip, DrawSVGPlugin, MotionPathPlugin);
}

export const MOTION_TOKENS = {
  fast: 0.2,
  base: 0.35,
  slow: 0.6,
  easeOut: 'power2.out',
  easeInOut: 'power2.inOut',
} as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export { gsap, useGSAP, Flip, DrawSVGPlugin, MotionPathPlugin };
