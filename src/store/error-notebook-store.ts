import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

export interface ErrorNotebookEntry {
  readonly id: string;
  readonly lessonId: string;
  readonly code: string;
  readonly errorType: string;
  readonly message: string;
  readonly timestamp: number;
  readonly count: number;
}

interface ErrorNotebookState {
  errors: ErrorNotebookEntry[];
  addError: (lessonId: string, code: string, errorType: string, message: string) => void;
  getTopErrors: (n: number) => ErrorNotebookEntry[];
  clearErrors: () => void;
}

export const ERROR_NOTEBOOK_STORAGE_KEY = 'pybuddy-error-notebook';

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function getErrorStorage(): StateStorage {
  if (typeof window === 'undefined') return noopStorage;

  try {
    return window.localStorage || noopStorage;
  } catch {
    return noopStorage;
  }
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export const useErrorNotebookStore = create<ErrorNotebookState>()(
  persist(
    (set, get) => ({
      errors: [],

      addError: (lessonId, code, errorType, message) => {
        const { errors } = get();

        const existingIndex = errors.findIndex(
          (e) => e.errorType === errorType && e.lessonId === lessonId
        );

        if (existingIndex !== -1) {
          const updatedErrors = [...errors];
          updatedErrors[existingIndex] = {
            ...updatedErrors[existingIndex],
            code,
            message,
            count: updatedErrors[existingIndex].count + 1,
            timestamp: Date.now(),
          };
          set({ errors: updatedErrors });
        } else {
          const newError: ErrorNotebookEntry = {
            id: generateId(),
            lessonId,
            code,
            errorType,
            message,
            timestamp: Date.now(),
            count: 1,
          };
          set({ errors: [newError, ...errors] });
        }
      },

      getTopErrors: (n) => {
        const { errors } = get();
        // Sort by count descending, then by timestamp descending (most recent first for ties)
        const sorted = [...errors].sort((a, b) => {
          if (b.count !== a.count) {
            return b.count - a.count;
          }
          return b.timestamp - a.timestamp;
        });
        return sorted.slice(0, n);
      },

      clearErrors: () => {
        set({ errors: [] });
      },
    }),
    {
      name: ERROR_NOTEBOOK_STORAGE_KEY,
      storage: createJSONStorage(getErrorStorage),
    }
  )
);
