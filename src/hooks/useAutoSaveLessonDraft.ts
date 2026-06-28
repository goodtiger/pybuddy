'use client';

import { useEffect, useRef } from 'react';
import { useLessonStore } from '@/store/lesson-store';
import { useUserStore } from '@/store/user-store';

const AUTO_SAVE_DELAY_MS = 10_000;

interface DraftSnapshot {
  readonly lessonId: string;
  readonly blocklyXml: string;
  readonly pythonCode: string;
  readonly userId: string;
}

function hasDraftContent(snapshot: DraftSnapshot) {
  return Boolean(snapshot.blocklyXml.trim() || snapshot.pythonCode.trim());
}

export function useAutoSaveLessonDraft(lessonId: string | null | undefined, blocklyXml: string, pythonCode: string) {
  const userId = useUserStore((state) => state.currentUserId);
  const saveLessonDraft = useLessonStore((state) => state.saveLessonDraft);
  const latestSnapshotRef = useRef<DraftSnapshot>({
    lessonId: lessonId || '',
    blocklyXml,
    pythonCode,
    userId,
  });

  useEffect(() => {
    latestSnapshotRef.current = {
      lessonId: lessonId || '',
      blocklyXml,
      pythonCode,
      userId,
    };
  }, [blocklyXml, lessonId, pythonCode, userId]);

  useEffect(() => {
    const saveLatestDraft = () => {
      const snapshot = latestSnapshotRef.current;
      if (!snapshot.lessonId || !hasDraftContent(snapshot)) return;

      saveLessonDraft(snapshot.userId, {
        lessonId: snapshot.lessonId,
        blocklyXml: snapshot.blocklyXml,
        pythonCode: snapshot.pythonCode,
        updatedAt: Date.now(),
      });
    };

    const timeoutId = window.setTimeout(saveLatestDraft, AUTO_SAVE_DELAY_MS);
    window.addEventListener('beforeunload', saveLatestDraft);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('beforeunload', saveLatestDraft);
    };
  }, [blocklyXml, lessonId, pythonCode, saveLessonDraft, userId]);
}
