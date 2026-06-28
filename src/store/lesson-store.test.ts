import { describe, expect, it } from 'vitest';
import { partializeLessonDraftState, type LessonDraft } from '@/store/lesson-store';
import type { Lesson } from '@/types/lesson';
import type { RunResult } from '@/types/runtime';

describe('partializeLessonDraftState', () => {
  it('persists only per-user lesson drafts', () => {
    const draft: LessonDraft = {
      lessonId: 'lesson_001',
      blocklyXml: '<xml></xml>',
      pythonCode: 'print("hi")',
      updatedAt: 10,
    };
    const lesson: Lesson = {
      id: 'lesson_001',
      level: 1,
      number: 1,
      title: 'Hello',
      phase: 'block',
      objectives: [],
      story: 'Story',
      blocks: { available: [] },
      expected_code: '',
      visual: { type: 'text_output', expected_result: '' },
      hints: [],
      validation: {
        must_contain: [],
        run_test: true,
      },
    };
    const runResult: RunResult = {
      output: ['hi'],
      error: null,
      canvasData: null,
      executionTime: 12,
      turtleCommands: [],
    };

    const persisted = partializeLessonDraftState({
      currentLesson: lesson,
      phase: 'code',
      blockXml: '<xml><block /></xml>',
      pythonCode: 'print("transient")',
      draftsByUser: { user_1: [draft] },
      isRunning: true,
      lastResult: runResult,
      hasError: true,
      hints: ['try again'],
      currentHintIndex: 1,
      aiMessages: [{ role: 'assistant', content: 'help', timestamp: new Date('2026-01-01T00:00:00.000Z') }],
      aiDailyQuota: 3,
      setCurrentLesson: () => undefined,
      setPhase: () => undefined,
      setBlocklyXml: () => undefined,
      setPythonCode: () => undefined,
      saveLessonDraft: () => undefined,
      getLessonDraft: () => null,
      restoreLessonDraft: () => undefined,
      discardLessonDraft: () => undefined,
      setRunning: () => undefined,
      setRunResult: () => undefined,
      nextHint: () => undefined,
      addAiMessage: () => undefined,
      decrementAiQuota: () => undefined,
      reset: () => undefined,
    });

    expect(persisted).toEqual({ draftsByUser: { user_1: [draft] } });
    expect(Object.keys(persisted)).toEqual(['draftsByUser']);
  });
});
