import type { Variants } from 'framer-motion';

/**
 * Shared Framer Motion variants for gold-framed dashboard widgets.
 * Uses GPU-composited properties only (`scale` & `opacity`) so mobile WebViews
 * stay smooth at 60fps and text remains razor sharp.
 */
export const goldWidgetBreatheVariants: Variants = {
  initial: {
    scale: 1,
    opacity: 1,
  },
  breathe: (customDelay: number = 0) => ({
    scale: [1, 1.0055, 1],
    transition: {
      duration: 4.6,
      repeat: Infinity,
      repeatType: 'mirror',
      ease: 'easeInOut',
      delay: customDelay,
    },
  }),
};

/**
 * Subtle warm-gold inner rim/aura glow overlay for `.moazen-widget` cards.
 * Layered inside gold-framed widgets with `pointer-events-none` and `opacity`
 * animation to create a serene "breathing" shimmer without box-shadow repaints.
 */
export const goldFrameGlowVariants: Variants = {
  initial: {
    opacity: 0.16,
  },
  breathe: (customDelay: number = 0) => ({
    opacity: [0.14, 0.48, 0.14],
    transition: {
      duration: 4.6,
      repeat: Infinity,
      repeatType: 'mirror',
      ease: 'easeInOut',
      delay: customDelay,
    },
  }),
};

/**
 * Resolves the active variant key while strictly honoring reduced motion preferences.
 */
export function resolveGoldBreatheAnimate(prefersReducedMotion: boolean | null | undefined): 'initial' | 'breathe' {
  return prefersReducedMotion ? 'initial' : 'breathe';
}
