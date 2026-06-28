'use client';

import { createElement, useEffect, useState } from 'react';

export function OfflineIndicator() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    // Set initial state
    setIsOffline(!navigator.onLine);

    // Listen for online/offline events
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) {
    return null;
  }

  return createElement(
    'div',
    {
      className:
        'fixed top-0 left-0 right-0 z-50 bg-yellow-100 text-yellow-800 py-2 px-4 text-center text-sm font-medium animate-fade-in',
    },
    createElement(
      'span',
      { className: 'flex items-center justify-center gap-2' },
      createElement('span', null, '⚠️'),
      createElement('span', null, "You're offline — keep learning! ✅")
    )
  );
}
