'use client';

import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { LessonDraft } from '@/store/lesson-store';
import { useLessonStore } from '@/store/lesson-store';
import { useUserStore } from '@/store/user-store';

const EMPTY_DRAFTS: readonly LessonDraft[] = [];

function formatDraftTime(updatedAt: number) {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(updatedAt));
}

export function DraftRecoveryBanner({ lessonId }: { readonly lessonId: string }) {
  const initialDraftAtRef = useRef<number | null>(null);
  const [dismissedDraftAt, setDismissedDraftAt] = useState<number | null>(null);
  const userId = useUserStore((state) => state.currentUserId);
  const userDrafts = useLessonStore((state) => state.draftsByUser[userId] || EMPTY_DRAFTS);
  const restoreLessonDraft = useLessonStore((state) => state.restoreLessonDraft);
  const discardLessonDraft = useLessonStore((state) => state.discardLessonDraft);

  const draft = useMemo<LessonDraft | null>(() => {
    return userDrafts.find((item) => item.lessonId === lessonId) || null;
  }, [lessonId, userDrafts]);

  if (draft && initialDraftAtRef.current === null) {
    initialDraftAtRef.current = draft.updatedAt;
  }

  if (!draft || draft.updatedAt !== initialDraftAtRef.current || dismissedDraftAt === draft.updatedAt) {
    return null;
  }

  return (
    <Card className="border-2 border-[#F59E0B] bg-[#FFFBEB] p-4 shadow-[0_8px_24px_rgba(245,158,11,0.16)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[15px] font-quicksand font-bold text-[#92400E]">发现上次没完成的代码</p>
          <p className="mt-1 text-[13px] text-[#6B7280]">自动保存于 {formatDraftTime(draft.updatedAt)}，可以恢复积木和 Python 代码。</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="ghost" onClick={() => discardLessonDraft(userId, lessonId)}>
            丢弃
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              restoreLessonDraft(draft);
              setDismissedDraftAt(draft.updatedAt);
            }}
          >
            恢复
          </Button>
        </div>
      </div>
    </Card>
  );
}
