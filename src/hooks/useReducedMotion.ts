'use client';

import { useEffect, useState } from 'react';

interface ReducedMotionResult {
  reduced: boolean;
}

/**
 * Hook to detect if the user prefers reduced motion.
 * SSR-safe: defaults to false on server.
 * 
 * @returns {ReducedMotionResult} - Object with `reduced` boolean
 */
export function useReducedMotion(): ReducedMotionResult {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    // SSR-safe: only access window on client
    if (typeof window === 'undefined') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Set initial value
    setReduced(mediaQuery.matches);

    // Listen for changes
    const handleChange = (event: MediaQueryListEvent) => {
      setReduced(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);

    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  return { reduced };
}
