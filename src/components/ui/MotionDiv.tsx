'use client';

import { motion, type HTMLMotionProps, type Variants } from 'framer-motion';
import { useReducedMotionContext } from './ReducedMotionProvider';

/**
 * Props for MotionDiv that extend motion.div props
 */
type MotionDivProps = HTMLMotionProps<'div'> & {
  /**
   * When reduced motion is enabled, this variant will be used instead of animate
   * @default 'visible'
   */
  reducedMotionVariant?: string;
};

/**
 * Wrapper around Framer Motion's motion.div that respects prefers-reduced-motion.
 * 
 * When reduced motion is enabled:
 * - Animations are skipped (instant transitions)
 * - Falls back to a plain div when reduced motion is active
 * 
 * @example
 * // Basic usage with animate prop
 * <MotionDiv
 *   initial={{ opacity: 0 }}
 *   animate={{ opacity: 1 }}
 *   transition={{ duration: 0.5 }}
 * >
 *   Content
 * </MotionDiv>
 * 
 * @example
 * // With variants
 * <MotionDiv
 *   variants={containerVariants}
 *   initial="hidden"
 *   animate="visible"
 * >
 *   Content
 * </MotionDiv>
 */
export function MotionDiv({ 
  children, 
  animate, 
  initial, 
  transition, 
  variants, 
  reducedMotionVariant = 'visible',
  ...props 
}: MotionDivProps) {
  const { reduced } = useReducedMotionContext();

  // When reduced motion is enabled, skip animations
  if (reduced) {
    // If variants are provided, use the reducedMotionVariant
    if (variants && typeof variants === 'object' && !(Array.isArray(variants))) {
      // Type assertion needed because Variants uses an index signature
      const reducedVariants = {
        ...variants,
        reduced: reducedMotionVariant,
      } as unknown as Variants;
      
      return (
        <motion.div
          variants={reducedVariants}
          initial="reduced"
          animate="reduced"
          transition={{ duration: 0 }}
          {...props}
        >
          {children}
        </motion.div>
      );
    }

    // If animate is provided, skip it with instant transition
    if (animate !== undefined) {
      return (
        <motion.div
          initial={initial}
          animate={animate}
          transition={{ duration: 0 }}
          {...props}
        >
          {children}
        </motion.div>
      );
    }

    // Otherwise, use plain div
    return (
      <div {...(props as React.HTMLAttributes<HTMLDivElement>)}>
        {children as React.ReactNode}
      </div>
    );
  }

  // When reduced motion is NOT enabled, use normal animations
  return (
    <motion.div
      animate={animate}
      initial={initial}
      transition={transition}
      variants={variants}
      {...props}
    >
      {children}
    </motion.div>
  );
}

MotionDiv.displayName = 'MotionDiv';
