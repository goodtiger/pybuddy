'use client';

import { useEffect, useState } from 'react';

interface ServiceWorkerState {
  isRegistered: boolean;
  isSupported: boolean;
  updateAvailable: boolean;
}

export function ServiceWorkerRegister() {
  const [state, setState] = useState<ServiceWorkerState>({
    isRegistered: false,
    isSupported: 'serviceWorker' in navigator,
    updateAvailable: false,
  });

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !state.isSupported) {
      return;
    }

    const registerServiceWorker = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        setState((prev) => ({ ...prev, isRegistered: true }));

        // Check for updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setState((prev) => ({ ...prev, updateAvailable: true }));
              }
            });
          }
        });

        // Listen for controller changes (new service worker activated)
        if (registration.active) {
          registration.active.addEventListener('statechange', () => {
            // Check if there's a new service worker ready
            if (registration.waiting) {
              setState((prev) => ({ ...prev, updateAvailable: true }));
            }
          });
        }
      } catch (error) {
        console.warn('PyBuddy service worker registration failed:', error);
      }
    };

    // Register on load if not in dev mode
    if (process.env.NODE_ENV === 'production' || location.hostname === 'localhost') {
      registerServiceWorker();
    }

    return () => {
      // Cleanup if needed
    };
  }, [state.isSupported]);

  // Show a small indicator when ready for offline
  if (state.isRegistered && !state.updateAvailable) {
    return (
      <div className="fixed bottom-4 right-4 z-50 bg-green-100 text-green-800 px-3 py-1.5 rounded-full text-xs font-medium shadow-lg animate-fade-in-up">
        <span className="flex items-center gap-1.5">
          <span>✅</span>
          <span>Ready for offline</span>
        </span>
      </div>
    );
  }

  return null;
}
