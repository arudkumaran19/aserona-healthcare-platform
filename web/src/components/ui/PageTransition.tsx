import React from 'react';
import { motion, useReducedMotion, type Variants } from 'framer-motion';

export interface PageTransitionProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * World-Class Smooth Page Transition Primitive
 * Meets WCAG 2.2 accessibility standard by honoring prefers-reduced-motion.
 */
export function PageTransition({ children, className = '', style }: PageTransitionProps) {
  const shouldReduceMotion = useReducedMotion();

  const variants: Variants = {
    initial: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : 6,
    },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        duration: shouldReduceMotion ? 0.01 : 0.18,
        ease: 'easeOut',
      },
    },
    exit: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : -4,
      transition: {
        duration: shouldReduceMotion ? 0.01 : 0.12,
        ease: 'easeIn',
      },
    },
  };

  return (
    <motion.div
      initial="initial"
      animate="animate"
      exit="exit"
      variants={variants}
      className={className}
      style={style}
    >
      {children}
    </motion.div>
  );
}
