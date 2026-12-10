'use client';

import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import {
  CLINICAL_DURATION,
  CLINICAL_EASE,
  DrawSVGPlugin,
  Flip,
  gsap,
  prefersReducedMotion,
  ScrollTrigger,
  useGSAP,
} from '@/lib/gsap-setup';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(MotionPathPlugin);
}

export const MOTION_TOKENS = {
  fast: CLINICAL_DURATION.fast,
  base: CLINICAL_DURATION.base,
  slow: 0.6,
  easeOut: CLINICAL_EASE,
  easeInOut: 'power2.inOut',
} as const;

export {
  gsap,
  useGSAP,
  Flip,
  ScrollTrigger,
  DrawSVGPlugin,
  MotionPathPlugin,
  prefersReducedMotion,
};
