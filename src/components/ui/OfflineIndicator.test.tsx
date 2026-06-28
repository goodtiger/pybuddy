import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OfflineIndicator } from './OfflineIndicator';

// Mock navigator.onLine
let online = true;
Object.defineProperty(navigator, 'onLine', {
  get: () => online,
});

// Mock addEventListener
const eventListeners: Record<string, (e: Event) => void> = {};
const originalAddEventListener = window.addEventListener;
const originalRemoveEventListener = window.removeEventListener;

beforeEach(() => {
  vi.clearAllMocks();
  online = true;
  
  window.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
    eventListeners[type] = listener as (e: Event) => void;
    return originalAddEventListener.call(window, type, listener, options);
  }) as typeof window.addEventListener;
  window.removeEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
    delete eventListeners[type];
    return originalRemoveEventListener.call(window, type, listener, options);
  }) as typeof window.removeEventListener;
});

afterEach(() => {
  cleanup();
  window.addEventListener = originalAddEventListener;
  window.removeEventListener = originalRemoveEventListener;
  delete eventListeners.online;
  delete eventListeners.offline;
});

describe('OfflineIndicator', () => {
  it('renders nothing when online', () => {
    online = true;
    render(createElement(OfflineIndicator));
    expect(screen.queryByText(/You're offline/)).not.toBeInTheDocument();
  });

  it('renders offline message when offline', async () => {
    online = false;
    render(createElement(OfflineIndicator));
    window.dispatchEvent(new Event('offline'));
    
    await waitFor(() => {
      expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    });
  });

  it('hides offline message when back online', async () => {
    online = false;
    render(createElement(OfflineIndicator));
    window.dispatchEvent(new Event('offline'));
    
    await waitFor(() => {
      expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    });

    online = true;
    window.dispatchEvent(new Event('online'));
    
    await waitFor(() => {
      expect(screen.queryByText(/You're offline/)).not.toBeInTheDocument();
    });
  });

  it('listens for online/offline events on mount', () => {
    render(createElement(OfflineIndicator));
    expect(eventListeners['online']).toBeDefined();
    expect(eventListeners['offline']).toBeDefined();
  });
});
