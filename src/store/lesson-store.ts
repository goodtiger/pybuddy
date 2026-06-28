import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { Lesson, Phase } from '@/types/lesson';
import type { RunResult, TutorMessage } from '@/types/runtime';

export const LESSON_DRAFT_STORAGE_KEY = 'pybuddy-lesson-drafts';
export const MAX_LESSON_DRAFTS_PER_USER = 30;

export interface LessonDraft {
  readonly lessonId: string;
  readonly blocklyXml: string;
  readonly pythonCode: string;
  readonly updatedAt: number;
}

export interface PersistedLessonDraftState {
  readonly draftsByUser: Record<string, LessonDraft[]>;
}

export interface SaveLessonDraftInput {
  readonly lessonId: string;
  readonly blocklyXml: string;
  readonly pythonCode: string;
  readonly updatedAt: number;
}

interface LessonState {
  currentLesson: Lesson | null;
  phase: Phase;
  blockXml: string;
  pythonCode: string;
  draftsByUser: Record<string, LessonDraft[]>;
  isRunning: boolean;
  lastResult: RunResult | null;
  hasError: boolean;
  hints: string[];
  currentHintIndex: number;
  aiMessages: TutorMessage[];
  aiDailyQuota: number;
  setCurrentLesson: (lesson: Lesson) => void;
  setPhase: (phase: Phase) => void;
  setBlocklyXml: (xml: string) => void;
  setPythonCode: (code: string) => void;
  saveLessonDraft: (userId: string, draft: SaveLessonDraftInput) => void;
  getLessonDraft: (userId: string, lessonId: string) => LessonDraft | null;
  restoreLessonDraft: (draft: LessonDraft) => void;
  discardLessonDraft: (userId: string, lessonId: string) => void;
  setRunning: (running: boolean) => void;
  setRunResult: (result: RunResult) => void;
  nextHint: () => void;
  addAiMessage: (msg: TutorMessage) => void;
  decrementAiQuota: () => void;
  reset: () => void;
}

function capLessonDrafts(drafts: readonly LessonDraft[]): LessonDraft[] {
  return [...drafts].sort((left, right) => right.updatedAt - left.updatedAt).slice(0, MAX_LESSON_DRAFTS_PER_USER);
}

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

function getDraftStorage(): StateStorage {
  if (typeof window === 'undefined') return noopStorage;

  try {
    return window.localStorage || noopStorage;
  } catch {
    return noopStorage;
  }
}

export function partializeLessonDraftState(state: LessonState): PersistedLessonDraftState {
  return {
    draftsByUser: state.draftsByUser,
  };
}

export const useLessonStore = create<LessonState>()(
  persist(
    (set, get) => ({
      currentLesson: null,
      phase: 'block',
      blockXml: '',
      pythonCode: '',
      draftsByUser: {},
      isRunning: false,
      lastResult: null,
      hasError: false,
      hints: [],
      currentHintIndex: 0,
      aiMessages: [],
      aiDailyQuota: 5,
      setCurrentLesson: (lesson) =>
        set({
          currentLesson: lesson,
          phase: lesson.phase,
          blockXml: '',
          pythonCode: '',
          hints: lesson.hints,
          currentHintIndex: 0,
          hasError: false,
          lastResult: null,
          aiMessages: [],
        }),
      setPhase: (phase) => set({ phase }),
      setBlocklyXml: (xml) => set({ blockXml: xml }),
      setPythonCode: (code) => set({ pythonCode: code }),
      saveLessonDraft: (userId, draft) =>
        set((state) => {
          const userDrafts = state.draftsByUser[userId] || [];
          const nextDrafts = capLessonDrafts([
            draft,
            ...userDrafts.filter((item) => item.lessonId !== draft.lessonId),
          ]);

          return {
            draftsByUser: {
              ...state.draftsByUser,
              [userId]: nextDrafts,
            },
          };
        }),
      getLessonDraft: (userId, lessonId) => {
        const userDrafts = get().draftsByUser[userId] || [];
        return userDrafts.find((draft) => draft.lessonId === lessonId) || null;
      },
      restoreLessonDraft: (draft) =>
        set({
          blockXml: draft.blocklyXml,
          pythonCode: draft.pythonCode,
          hasError: false,
          lastResult: null,
          isRunning: false,
        }),
      discardLessonDraft: (userId, lessonId) =>
        set((state) => {
          const nextUserDrafts = (state.draftsByUser[userId] || []).filter((draft) => draft.lessonId !== lessonId);
          const nextDraftsByUser = { ...state.draftsByUser };

          if (nextUserDrafts.length === 0) {
            delete nextDraftsByUser[userId];
          } else {
            nextDraftsByUser[userId] = nextUserDrafts;
          }

          return { draftsByUser: nextDraftsByUser };
        }),
      setRunning: (running) => set({ isRunning: running }),
      setRunResult: (result) => set({ lastResult: result, hasError: result.error !== null }),
      nextHint: () => set((state) => ({ currentHintIndex: Math.min(state.currentHintIndex + 1, state.hints.length - 1) })),
      addAiMessage: (msg) => set((state) => ({ aiMessages: [...state.aiMessages, msg] })),
      decrementAiQuota: () => set((state) => ({ aiDailyQuota: Math.max(0, state.aiDailyQuota - 1) })),
      reset: () => set({
        blockXml: '',
        pythonCode: '',
        hasError: false,
        lastResult: null,
        isRunning: false,
        currentHintIndex: 0,
      }),
    }),
    {
      name: LESSON_DRAFT_STORAGE_KEY,
      storage: createJSONStorage(getDraftStorage),
      partialize: partializeLessonDraftState,
    }
  )
);
