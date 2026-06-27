'use client';

import { useRef, useEffect } from 'react';
import { skulptRunner } from '@/lib/runtime/skulpt-runner';
import { useLessonStore } from '@/store/lesson-store';
import { parseFriendlyError } from '@/lib/runtime/error-parser';

export function TurtleCanvas() {
  const targetRef = useRef<HTMLDivElement>(null);
  const isRunning = useLessonStore((s) => s.isRunning);
  const hasError = useLessonStore((s) => s.hasError);
  const lastResult = useLessonStore((s) => s.lastResult);

  useEffect(() => {
    if (targetRef.current) {
      skulptRunner.setTurtleTarget(targetRef.current);
    }
  }, []);

  const clearCanvas = () => {
    if (targetRef.current) {
      targetRef.current.replaceChildren();
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="workspace-panel-header flex items-center justify-between px-4 py-3">
        <span className="text-[14px] font-heading font-bold text-[#2563EB]">魔法画布</span>
        <button
          onClick={clearCanvas}
          className="rounded-full px-3 py-1 text-[13px] font-heading font-bold text-[#64748B] transition-colors hover:bg-[#EFF6FF] hover:text-[#2563EB] no-select"
        >
          清空
        </button>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        <div
          className="relative flex-1 overflow-hidden rounded-[18px] border border-[#BFDBFE] shadow-inner"
          style={{
            minHeight: '260px',
            backgroundColor: '#ffffff',
            backgroundImage:
              'linear-gradient(rgba(59,130,246,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.05) 1px, transparent 1px), radial-gradient(circle, rgba(74,144,226,0.13) 1.5px, transparent 1.5px)',
            backgroundSize: '48px 48px, 48px 48px, 24px 24px',
          }}
        >
          <div ref={targetRef} className="h-full w-full" />
          {isRunning && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/85 backdrop-blur-sm">
              <span className="text-kid-lg">Python 正在跑步...</span>
            </div>
          )}
          {!lastResult && !isRunning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-kid-base text-gray-400">
              <span className="mb-3 text-5xl">画</span>
              <span>拖拽积木后点“运行代码”</span>
              <span className="text-kid-sm">小海龟会在这里画出结果</span>
            </div>
          )}
        </div>
        {lastResult && !hasError && (
          <div className="rounded-[14px] border border-[#86EFAC] bg-[#F0FDF4] p-3 text-kid-sm font-heading text-[#166534]">
            运行成功，用时 {lastResult.executionTime}ms
          </div>
        )}
        {hasError && lastResult?.error && (
          <div className="rounded-[14px] border border-[#FCA5A5] bg-red-50 p-3 text-kid-base text-error">
            {parseFriendlyError(lastResult.error)}
          </div>
        )}
      </div>
    </div>
  );
}
