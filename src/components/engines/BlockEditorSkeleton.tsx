'use client';

export function BlockEditorSkeleton() {
  return (
    <div className="flex h-full min-h-[300px] flex-col gap-2">
      <div className="flex min-h-[300px] flex-1 overflow-hidden rounded-kid-md border-2 border-primary-container bg-white">
        <div className="hidden w-24 shrink-0 flex-col gap-3 border-r-2 border-primary-container bg-[#DBEAFE]/50 p-3 sm:flex">
          <div className="h-8 rounded-[12px] bg-[#93C5FD]/70" />
          <div className="h-8 rounded-[12px] bg-[#BFDBFE]/80" />
          <div className="h-8 rounded-[12px] bg-[#93C5FD]/60" />
          <div className="h-8 rounded-[12px] bg-[#BFDBFE]/70" />
        </div>
        <div className="relative flex-1 bg-[linear-gradient(#DBEAFE_1px,transparent_1px),linear-gradient(90deg,#DBEAFE_1px,transparent_1px)] bg-[size:24px_24px] p-5">
          <div className="absolute left-5 top-5 h-10 w-36 rounded-[14px] bg-[#FDE68A]/80" />
          <div className="absolute left-12 top-20 h-10 w-44 rounded-[14px] bg-[#86EFAC]/80" />
          <div className="absolute left-7 top-36 h-10 w-32 rounded-[14px] bg-[#FCA5A5]/75" />
          <div className="absolute bottom-5 right-5 h-9 w-24 rounded-full bg-[#DBEAFE]" />
        </div>
      </div>
    </div>
  );
}
