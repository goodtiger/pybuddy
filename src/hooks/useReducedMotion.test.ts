import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReducedMotion } from '@/hooks/useReducedMotion';

type ChangeListener = (event: MediaQueryListEvent) => void;

interface MockMediaQueryList {
  matches: boolean;
  media: string;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  dispatch: (matches: boolean) => void;
}

function createMockMediaQueryList(initialMatches: boolean): MockMediaQueryList {
  const listeners = new Set<ChangeListener>();
  const mql: MockMediaQueryList = {
    matches: initialMatches,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: vi.fn((event: string, listener: ChangeListener) => {
      if (event === 'change') {
        listeners.add(listener);
      }
    }),
    removeEventListener: vi.fn((event: string, listener: ChangeListener) => {
      if (event === 'change') {
        listeners.delete(listener);
      }
    }),
    dispatch: (matches: boolean) => {
      mql.matches = matches;
      const event = { matches, media: mql.media } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    },
  };
  return mql;
}

describe('useReducedMotion', () => {
  let matchMediaMock: ReturnType<typeof vi.fn>;
  let mockMql: MockMediaQueryList;

  beforeEach(() => {
    mockMql = createMockMediaQueryList(false);
    matchMediaMock = vi.fn().mockReturnValue(mockMql);
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: matchMediaMock,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns reduced=false when the user does not prefer reduced motion', () => {
    mockMql = createMockMediaQueryList(false);
    matchMediaMock.mockReturnValue(mockMql);

    const { result } = renderHook(() => useReducedMotion());

    expect(result.current.reduced).toBe(false);
  });

  it('returns reduced=true when the user prefers reduced motion', () => {
    mockMql = createMockMediaQueryList(true);
    matchMediaMock.mockReturnValue(mockMql);

    const { result } = renderHook(() => useReducedMotion());

    expect(result.current.reduced).toBe(true);
  });

  it('queries matchMedia with the prefers-reduced-motion: reduce media query', () => {
    renderHook(() => useReducedMotion());

    expect(matchMediaMock).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });

  it('subscribes to media query change events', () => {
    renderHook(() => useReducedMotion());

    expect(mockMql.addEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('updates state when the media query change event fires', () => {
    const { result } = renderHook(() => useReducedMotion());

    expect(result.current.reduced).toBe(false);

    act(() => {
      mockMql.dispatch(true);
    });

    expect(result.current.reduced).toBe(true);

    act(() => {
      mockMql.dispatch(false);
    });

    expect(result.current.reduced).toBe(false);
  });

  it('removes the change listener on unmount', () => {
    const { unmount } = renderHook(() => useReducedMotion());

    expect(mockMql.removeEventListener).not.toHaveBeenCalled();

    unmount();

    expect(mockMql.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
  });

  it('does not update state after unmount when the media query changes', () => {
    const { result, unmount } = renderHook(() => useReducedMotion());

    const initialReduced = result.current.reduced;
    unmount();

    act(() => {
      mockMql.dispatch(!initialReduced);
    });

    // The hook is unmounted; the value returned from the captured ref should
    // remain at the last value rendered before unmount.
    expect(result.current.reduced).toBe(initialReduced);
  });
});
