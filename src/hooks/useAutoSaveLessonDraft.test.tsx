import { render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAutoSaveLessonDraft } from '@/hooks/useAutoSaveLessonDraft';
import { useLessonStore } from '@/store/lesson-store';
import { DEFAULT_USER_ID } from '@/store/progress-store';

function AutoSaveHarness({
  lessonId,
  blocklyXml,
  pythonCode,
}: {
  readonly lessonId: string;
  readonly blocklyXml: string;
  readonly pythonCode: string;
}) {
  useAutoSaveLessonDraft(lessonId, blocklyXml, pythonCode);
  return null;
}

describe('useAutoSaveLessonDraft', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-28T12:00:00.000Z'));
    useLessonStore.setState({ draftsByUser: {} });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves the latest draft after the debounce delay', () => {
    const { rerender } = render(
      createElement(AutoSaveHarness, { lessonId: 'lesson_001', blocklyXml: '<xml />', pythonCode: 'print(1)' })
    );

    vi.advanceTimersByTime(9_000);
    expect(useLessonStore.getState().getLessonDraft(DEFAULT_USER_ID, 'lesson_001')).toBeNull();

    rerender(
      createElement(AutoSaveHarness, { lessonId: 'lesson_001', blocklyXml: '<xml><block /></xml>', pythonCode: 'print(2)' })
    );
    vi.advanceTimersByTime(10_000);

    expect(useLessonStore.getState().getLessonDraft(DEFAULT_USER_ID, 'lesson_001')).toEqual({
      lessonId: 'lesson_001',
      blocklyXml: '<xml><block /></xml>',
      pythonCode: 'print(2)',
      updatedAt: new Date('2026-06-28T12:00:19.000Z').getTime(),
    });
  });

  it('saves immediately before the page unloads', () => {
    render(createElement(AutoSaveHarness, { lessonId: 'lesson_002', blocklyXml: '<xml />', pythonCode: 'print(3)' }));

    window.dispatchEvent(new Event('beforeunload'));

    expect(useLessonStore.getState().getLessonDraft(DEFAULT_USER_ID, 'lesson_002')).toEqual({
      lessonId: 'lesson_002',
      blocklyXml: '<xml />',
      pythonCode: 'print(3)',
      updatedAt: new Date('2026-06-28T12:00:00.000Z').getTime(),
    });
  });
});
