'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { MascotAvatar } from '@/components/ui/mascot-avatar';
import { Button } from '@/components/ui/button';
import { useErrorNotebookStore, type ErrorNotebookEntry } from '@/store/error-notebook-store';

function groupErrorsByType(errors: readonly ErrorNotebookEntry[]) {
  const grouped = new Map<string, ErrorNotebookEntry[]>();

  errors.forEach((error) => {
    const existing = grouped.get(error.errorType) || [];
    grouped.set(error.errorType, [...existing, error]);
  });

  return grouped;
}

function getLessonLabel(lessonId: string): string {
  const lessonNumber = Number(lessonId.replace('lesson_', ''));
  if (!Number.isFinite(lessonNumber) || lessonNumber <= 0) return lessonId;

  return `第 ${lessonNumber} 课`;
}

function getErrorGroupCount(errors: readonly ErrorNotebookEntry[]): number {
  return errors.reduce((total, error) => total + error.count, 0);
}

function ErrorNotebookRow({
  error,
  onPractice,
}: {
  error: ErrorNotebookEntry;
  onPractice: (lessonId: string) => void;
}) {
  return (
    <div className="rounded-kid-md bg-white p-3 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="rounded-kid-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">
              {error.errorType}
            </span>
            <span className="text-[10px] text-gray-500">
              {getLessonLabel(error.lessonId)} • {new Date(error.timestamp).toLocaleDateString('zh-CN')}
            </span>
          </div>
          <p className="mt-2 text-[13px] text-gray-700">{error.message}</p>
          <div className="mt-2 rounded-kid-md bg-gray-50 p-2">
            <pre className="max-h-24 overflow-auto font-code text-[11px] text-gray-600">
              {error.code}
            </pre>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center">
          <span className="text-[24px] font-bold text-primary">{error.count}</span>
          <span className="text-[10px] text-gray-500">次</span>
        </div>
      </div>
      <div className="mt-3 flex justify-end">
        <Button
          variant="secondary"
          onClick={() => onPractice(error.lessonId)}
          className="h-9 px-3 text-kid-sm"
        >
          练习这课
        </Button>
      </div>
    </div>
  );
}

export function ErrorNotebook({
  onPracticeLesson,
}: {
  onPracticeLesson?: (lessonId: string) => void;
}) {
  const { errors, clearErrors, getTopErrors } = useErrorNotebookStore();
  const [expandedGroups, setExpandedGroups] = useState<ReadonlySet<string>>(() => new Set());

  const topErrors = getTopErrors(5);
  const groupedErrors = groupErrorsByType(errors);
  const totalAttempts = getErrorGroupCount(errors);

  const toggleGroup = (errorType: string) => {
    setExpandedGroups((current) => {
      const next = new Set(current);
      if (next.has(errorType)) {
        next.delete(errorType);
      } else {
        next.add(errorType);
      }
      return next;
    });
  };

  const handlePractice = (lessonId: string) => {
    if (onPracticeLesson) {
      onPracticeLesson(lessonId);
    } else {
      window.location.href = `/learn/${lessonId}`;
    }
  };

  if (errors.length === 0) {
    return (
      <Card className="flex flex-col items-center justify-center p-8 text-center">
        <MascotAvatar expression="happy" size="xl" />
        <h2 className="mt-4 text-kid-xl font-heading font-bold text-gray-900">
          错题本是空的
        </h2>
        <p className="mt-2 text-kid-base text-gray-600">
          完成课程时如果出错，错误会被自动记录到这里。
        </p>
        <p className="mt-1 text-kid-sm text-gray-500">
          每次出错后，系统会帮你记录错误类型和代码，方便复习。
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-kid-xl font-heading font-bold text-gray-900">错题本</h2>
          <p className="text-kid-sm text-gray-600">
            你已经记录了 {errors.length} 类错误，共练习修正 {totalAttempts} 次。
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={clearErrors}
          className="h-9 px-3 text-kid-sm text-error"
        >
          清空记录
        </Button>
      </div>

      {/* Top Errors Section */}
      {topErrors.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge variant="level">热门错误</Badge>
            <span className="text-kid-sm text-gray-600">
              最常犯的 {topErrors.length} 个错误
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {topErrors.map((error) => (
              <ErrorNotebookRow
                key={error.id}
                error={error}
                onPractice={handlePractice}
              />
            ))}
          </div>
        </div>
      )}

      {/* All Errors Grouped by Type */}
      {groupedErrors.size > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Badge variant="level">全部错误</Badge>
            <span className="text-kid-sm text-gray-600">
              按错误类型分组
            </span>
          </div>

          {Array.from(groupedErrors.entries()).map(([errorType, errorGroup]) => (
            <div key={errorType} className="rounded-kid-lg border-2 border-primary-container bg-primary/5 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-kid-full bg-orange-100 px-3 py-1 text-kid-sm font-bold text-orange-700">
                    {errorType}
                  </span>
                  <span className="text-kid-sm text-gray-600">
                    共 {getErrorGroupCount(errorGroup)} 次
                  </span>
                </div>
                <Button
                  variant="ghost"
                  onClick={() => toggleGroup(errorType)}
                  className="h-9 px-3 text-kid-sm"
                >
                  {expandedGroups.has(errorType) ? '收起' : '展开'}
                </Button>
              </div>

              {expandedGroups.has(errorType) && (
                <div className="space-y-3">
                  {errorGroup.map((error) => (
                    <ErrorNotebookRow
                      key={error.id}
                      error={error}
                      onPractice={handlePractice}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
