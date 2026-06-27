'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { LockIcon, StarIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MascotAvatar } from '@/components/ui/mascot-avatar';
import { TurtleMascot } from '@/components/ui/turtle-mascot';
import { getProgressLessonKey } from '@/lib/courses/course-constants';
import { getLearnPath } from '@/lib/courses/lesson-routing';
import { useProgressStore } from '@/store/progress-store';
import { useUserStore } from '@/store/user-store';
import type { Lesson } from '@/types/lesson';

const SPACING = 220;
const ZONE_COLORS = ['#7C3AED', '#0F9F78', '#C08403', '#2563EB'];
const ZONE_BACKGROUNDS = [
  'linear-gradient(180deg, #F5F3FF 0%, #EEF2FF 100%)',
  'linear-gradient(180deg, #ECFDF5 0%, #E0F2FE 100%)',
  'linear-gradient(180deg, #FFFBEB 0%, #F7FEE7 100%)',
  'linear-gradient(180deg, #EFF6FF 0%, #F8FAFC 100%)',
];
const ZONE_LABELS: Record<number, string[]> = {
  1: ['基础语法', '海龟入门', '循环图形', '综合创作'],
  2: ['条件判断', '随机与列表', '函数魔法', '综合项目'],
};

interface CourseLevelResponse {
  data?: {
    level: number;
    title: string;
    description: string;
    lesson_count: number;
    lessons: Lesson[];
  };
}

function lessonNumberFromId(id: string) {
  return Number(id.split('_')[1] || 0);
}

function buildZones(total: number, level: number) {
  const labels = ZONE_LABELS[level] || ZONE_LABELS[1];
  const zoneSize = Math.max(1, Math.ceil(total / labels.length));

  return labels
    .map((label, index) => ({
      name: `Zone ${index + 1}: ${label}`,
      color: ZONE_COLORS[index],
      start: index * zoneSize,
      end: Math.min(total, (index + 1) * zoneSize),
    }))
    .filter((zone) => zone.start < total);
}

export default function MapPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { completedLessons, lessonStars, currentLevel, currentLesson, streakDays, totalStars } = useProgressStore();
  const { nickname, users } = useUserStore();
  const selectedLevel = Number(searchParams.get('level') || 1);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [courseLevel, setCourseLevel] = useState(selectedLevel);
  const [courseTitle, setCourseTitle] = useState('积木启蒙岛');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [pathOffset, setPathOffset] = useState(2000);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadCourse() {
      try {
        const response = await fetch(`/api/v1/courses/${selectedLevel}`);
        if (!response.ok) throw new Error('Course request failed');
        const payload = (await response.json()) as CourseLevelResponse;
        if (!payload.data) throw new Error('Course payload missing');
        if (!cancelled) {
          setLessons(payload.data.lessons);
          setCourseLevel(payload.data.level);
          setCourseTitle(payload.data.title);
        }
      } catch {
        if (!cancelled) setLoadError('课程地图加载失败，请稍后再试。');
      }
    }

    loadCourse();

    return () => {
      cancelled = true;
    };
  }, [selectedLevel]);

  const svgHeight = useMemo(() => 50 + Math.max(0, lessons.length - 1) * SPACING + 200, [lessons.length]);
  const zones = useMemo(() => buildZones(lessons.length, courseLevel), [lessons.length, courseLevel]);
  const nodePositions = useMemo(
    () =>
      lessons.map((_, index) => ({
        x: 256 + Math.sin(index * 0.9) * 100,
        y: 50 + index * SPACING,
      })),
    [lessons]
  );
  const pathD = useMemo(
    () =>
      lessons
        .map((_, index) => {
          const y = 50 + index * SPACING;
          const x = 256 + Math.sin(index * 0.9) * 100;
          if (index === 0) return `M ${x} ${y}`;
          const prevX = 256 + Math.sin((index - 1) * 0.9) * 100;
          const prevY = 50 + (index - 1) * SPACING;
          const midY = (prevY + y) / 2;
          return `C ${prevX} ${midY} ${x} ${midY} ${x} ${y}`;
        })
        .join('\n  '),
    [lessons]
  );

  useEffect(() => {
    const handleScroll = () => {
      if (!svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const scrollProgress = Math.min(1, Math.max(0, -rect.top / Math.max(1, svgHeight - window.innerHeight)));
      const pathLength = svgHeight * 1.2;
      setPathOffset(pathLength - scrollProgress * pathLength);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [svgHeight]);

  const completedInLevel = useMemo(
    () => lessons.filter((lesson) => completedLessons.includes(getProgressLessonKey(lesson.level, lesson.id))),
    [completedLessons, lessons]
  );
  const progressPercent = lessons.length ? Math.round((completedInLevel.length / lessons.length) * 100) : 0;
  const displayedCurrentLesson =
    currentLevel === courseLevel ? currentLesson : Math.min(completedInLevel.length + 1, Math.max(1, lessons.length));
  const nextLesson = lessons.find((lesson) => !completedLessons.includes(getProgressLessonKey(lesson.level, lesson.id))) || lessons[lessons.length - 1];

  if (loadError) {
    return (
      <div className="min-h-screen bg-background p-kid-md">
        <Card className="mx-auto mt-kid-lg max-w-xl border-2 border-error/40 p-kid-md text-center">
          <MascotAvatar expression="confused" size="xl" />
          <h1 className="mt-4 text-kid-xl font-heading font-bold text-error">地图打不开</h1>
          <p className="mt-2 text-kid-base text-gray-600">{loadError}</p>
          <Button className="mt-5" onClick={() => window.location.reload()}>
            重新加载
          </Button>
        </Card>
      </div>
    );
  }

  if (lessons.length === 0) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-kid-lg text-primary">🐢 正在铺好课程地图...</div>
      </div>
    );
  }

  return (
    <div className="map-world-bg relative min-h-screen bg-noise-overlay pb-20 md:pb-0">
      <Card className="surface-card-strong relative z-30 mx-auto mb-4 mt-4 w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-[18px] bg-white/95 p-0 md:fixed md:right-4 md:top-4 md:mx-0 md:mb-0 md:mt-0">
        <div className="bg-gradient-to-r from-[#2563EB] to-[#16A34A] p-4 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-[16px] bg-white/95 p-1 shadow-sm">
              <MascotAvatar expression="happy" size="md" />
            </div>
            <div className="min-w-0">
              <p className="text-[16px] font-quicksand font-bold">Level {courseLevel}</p>
              <p className="truncate text-[13px] text-white/80">{nickname} · {courseTitle}</p>
            </div>
          </div>
        </div>
        <div className="p-4">
          <div className="mb-3">
            <div className="mb-1 flex items-center justify-between text-[12px] font-quicksand font-bold text-[#334155]">
              <span>课程进度</span>
              <span>{progressPercent}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-[#E2E8F0]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#22C55E] to-[#3B82F6] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[12px] bg-[#FFFBEB] p-2">
              <StarIcon className="h-4 w-4 text-[#F59E0B]" filled />
              <p className="mt-1 text-[13px] font-quicksand font-bold text-[#1F2937]">{totalStars}</p>
              <p className="text-[11px] text-[#92400E]">星星</p>
            </div>
            <div className="rounded-[12px] bg-[#FEF2F2] p-2">
              <span className="text-[16px] text-[#EF4444]">火</span>
              <p className="mt-1 text-[13px] font-quicksand font-bold text-[#1F2937]">{streakDays}</p>
              <p className="text-[11px] text-[#991B1B]">连续</p>
            </div>
            <div className="rounded-[12px] bg-[#EFF6FF] p-2">
              <span className="text-[16px] text-[#2563EB]">课</span>
              <p className="mt-1 text-[13px] font-quicksand font-bold text-[#1F2937]">
                {completedInLevel.length}/{lessons.length}
              </p>
              <p className="text-[11px] text-[#1D4ED8]">完成</p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((level) => (
              <button
                key={level}
                onClick={() => router.push(`/map?level=${level}`)}
                className={`rounded-full px-2 py-2 text-[13px] font-quicksand font-bold transition-all ${
                  level === courseLevel
                    ? 'bg-[#2563EB] text-white shadow-[0_8px_18px_rgba(37,99,235,0.22)]'
                    : 'bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE]'
                }`}
              >
                L{level}
              </button>
            ))}
          </div>
          <Button
            className="mt-4 w-full"
            onClick={() => {
              if (nextLesson) router.push(getLearnPath(nextLesson.level, nextLesson.id));
            }}
          >
            继续学习
          </Button>
          <Button className="mt-2 w-full" variant="ghost" onClick={() => router.push('/register')}>
            {users.length > 1 ? '切换学员' : '新增学员'}
          </Button>
        </div>
      </Card>

      <div className="relative" style={{ height: `${svgHeight}px` }}>
        {zones.map((zone, index) => (
          <div
            key={zone.name}
            className="absolute w-full overflow-hidden border-y border-white/70"
            style={{
              background: ZONE_BACKGROUNDS[index % ZONE_BACKGROUNDS.length],
              top: `${zone.start * SPACING}px`,
              height: `${(zone.end - zone.start) * SPACING}px`,
            }}
          >
            <div
              className="absolute left-1/2 top-0 h-full w-[min(36rem,88vw)] -translate-x-1/2 opacity-40"
              style={{
                background: `radial-gradient(circle at 50% 20%, ${zone.color}2E 0, transparent 44%)`,
              }}
            />
            <div className="relative mx-auto flex max-w-[720px] justify-center pt-4">
              <h2
                className="rounded-full border border-white/80 bg-white/80 px-4 py-2 text-center text-[15px] font-quicksand font-bold shadow-[0_8px_24px_rgba(15,23,42,0.08)] backdrop-blur-sm"
                style={{ color: zone.color }}
              >
                {zone.name}
              </h2>
            </div>
          </div>
        ))}

        <svg
          ref={svgRef}
          className="pointer-events-none absolute left-1/2 top-0 w-[512px] -translate-x-1/2"
          style={{ height: `${svgHeight}px`, zIndex: 1 }}
          viewBox={`0 0 512 ${svgHeight}`}
          fill="none"
        >
          <path
            d={`M 256 50 L 256 ${Math.max(50, svgHeight - 180)}`}
            stroke="rgba(100,116,139,0.2)"
            strokeWidth="4"
            strokeDasharray="8 8"
            strokeLinecap="round"
          />
          <path
            d={pathD}
            stroke="#2563EB"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="2000"
            strokeDashoffset={pathOffset}
            className="transition-none"
          />
        </svg>

        {lessons.map((lesson, index) => {
          const pos = nodePositions[index];
          const lessonNumber = lessonNumberFromId(lesson.id);
          const lessonKey = getProgressLessonKey(lesson.level, lesson.id);
          const isCompleted = completedLessons.includes(lessonKey);
          const isCurrent = lessonNumber === displayedCurrentLesson && !isCompleted;
          const isLocked = lessonNumber > displayedCurrentLesson;
          const stars = lessonStars[lessonKey] || 0;

          return (
            <motion.button
              key={lesson.id}
              onClick={() => !isLocked && setSelectedLesson(lesson)}
              disabled={isLocked}
              className={`absolute z-10 flex h-[62px] w-[62px] items-center justify-center rounded-full border text-[13px] font-bold transition-transform no-select active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#93C5FD] ${
                isCompleted
                  ? 'border-white bg-white text-[#1F2937] shadow-[0_10px_24px_rgba(15,23,42,0.12)]'
                  : isCurrent
                  ? 'map-node-current border-[#22C55E] bg-white text-[#1F2937] shadow-[0_12px_30px_rgba(22,163,74,0.24)] ring-4 ring-[#BBF7D0]'
                  : 'cursor-not-allowed border-[#CBD5E1] bg-white/50 text-[#64748B] shadow-[0_8px_18px_rgba(15,23,42,0.06)] backdrop-blur-sm'
              }`}
              style={{ left: `calc(50% + ${pos.x - 256 - 31}px)`, top: `${pos.y}px` }}
              whileHover={!isLocked ? { scale: 1.15 } : {}}
              initial={{ scale: 0 }}
              whileInView={{ scale: 1 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ type: 'spring', delay: index * 0.04 }}
              title={lesson.title}
            >
              {isCompleted ? (
                <div className="flex flex-col items-center">
                  <StarIcon className="h-5 w-5" filled />
                  <span className="text-[10px] text-[#F59E0B]">{stars}/3</span>
                </div>
              ) : isCurrent ? (
                <TurtleMascot expression="happy" size="sm" animate={false} className="scale-50" />
              ) : (
                <LockIcon className="h-5 w-5 text-[#94A3B8]" />
              )}
            </motion.button>
          );
        })}
      </div>

      {selectedLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-sm rounded-[16px] bg-white p-6 shadow-[0_8px_32px_rgba(0,0,0,0.15)]"
          >
            <p className="text-center text-[13px] font-quicksand font-bold text-[#3B82F6]">
              第 {selectedLesson.number} 课
            </p>
            <h3 className="mb-3 mt-1 text-center text-[20px] font-quicksand font-bold text-[#1F2937]">
              {selectedLesson.title}
            </h3>
            <p className="mb-4 text-center text-[15px] text-[#6B7280]">{selectedLesson.objectives.join(' / ')}</p>
            <div className="flex gap-3">
              <Button variant="ghost" className="flex-1" onClick={() => setSelectedLesson(null)}>
                取消
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  useProgressStore.getState().setCurrentLesson(selectedLesson.number, selectedLesson.level);
                  router.push(getLearnPath(selectedLesson.level, selectedLesson.id));
                }}
              >
                开始
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
