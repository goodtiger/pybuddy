'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface ReducedMotionContextType {
  reduced: boolean;
}

const ReducedMotionContext = createContext<ReducedMotionContextType | undefined>(undefined);

/**
 * Provider component that wraps the app and provides reduced-motion state to descendants.
 * SSR-safe: defaults to false on server.
 */
export function ReducedMotionProvider({ children }: { children: ReactNode }) {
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

  return (
    <ReducedMotionContext.Provider value={{ reduced }}>
      {children}
    </ReducedMotionContext.Provider>
  );
}

/**
 * Hook to access the reduced-motion context.
 * 
 * @throws {Error} If used outside of ReducedMotionProvider
 * @returns {ReducedMotionContextType} - Object with `reduced` boolean
 */
export function useReducedMotionContext(): ReducedMotionContextType {
  const context = useContext(ReducedMotionContext);
  if (context === undefined) {
    throw new Error('useReducedMotionContext must be used within a ReducedMotionProvider');
  }
  return context;
}
