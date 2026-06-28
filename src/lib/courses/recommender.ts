import type { ErrorNotebookEntry } from '@/store/error-notebook-store';
import {
  LEVEL_LESSON_COUNTS,
  getLessonCountForLevel,
  getProgressLessonKey,
  normalizeProgressLessonKey,
} from './course-constants';

export const SKILL_LESSON_MAPPING: Record<string, readonly string[]> = {
  variables: ['lesson_001', 'lesson_002', 'lesson_003'],
  loops: ['lesson_004', 'lesson_005', 'lesson_006'],
  functions: ['lesson_013', 'lesson_014', 'lesson_015'],
  conditionals: [],
  strings: ['lesson_011', 'lesson_012'],
  lists: [],
};

const LEVEL_SKILL_LESSONS: Record<string, ReadonlyArray<{ level: number; lessonId: string }>> = {
  variables: [
    { level: 1, lessonId: 'lesson_001' },
    { level: 1, lessonId: 'lesson_002' },
    { level: 1, lessonId: 'lesson_003' },
  ],
  loops: [
    { level: 1, lessonId: 'lesson_004' },
    { level: 1, lessonId: 'lesson_005' },
    { level: 1, lessonId: 'lesson_006' },
    { level: 1, lessonId: 'lesson_007' },
    { level: 1, lessonId: 'lesson_008' },
    { level: 1, lessonId: 'lesson_009' },
    { level: 1, lessonId: 'lesson_010' },
    { level: 1, lessonId: 'lesson_012' },
    { level: 2, lessonId: 'lesson_005' },
    { level: 2, lessonId: 'lesson_009' },
    { level: 2, lessonId: 'lesson_012' },
    { level: 3, lessonId: 'lesson_001' },
    { level: 3, lessonId: 'lesson_002' },
    { level: 3, lessonId: 'lesson_011' },
  ],
  functions: [
    { level: 1, lessonId: 'lesson_013' },
    { level: 1, lessonId: 'lesson_014' },
    { level: 1, lessonId: 'lesson_015' },
    { level: 2, lessonId: 'lesson_006' },
    { level: 2, lessonId: 'lesson_007' },
    { level: 2, lessonId: 'lesson_010' },
    { level: 2, lessonId: 'lesson_012' },
    { level: 3, lessonId: 'lesson_012' },
    { level: 3, lessonId: 'lesson_014' },
    { level: 3, lessonId: 'lesson_015' },
  ],
  conditionals: [
    { level: 2, lessonId: 'lesson_001' },
    { level: 2, lessonId: 'lesson_002' },
    { level: 2, lessonId: 'lesson_008' },
    { level: 2, lessonId: 'lesson_011' },
    { level: 3, lessonId: 'lesson_004' },
    { level: 3, lessonId: 'lesson_013' },
  ],
  strings: [
    { level: 1, lessonId: 'lesson_011' },
    { level: 1, lessonId: 'lesson_012' },
    { level: 3, lessonId: 'lesson_003' },
    { level: 3, lessonId: 'lesson_005' },
    { level: 3, lessonId: 'lesson_006' },
    { level: 3, lessonId: 'lesson_009' },
    { level: 3, lessonId: 'lesson_010' },
  ],
  lists: [
    { level: 2, lessonId: 'lesson_003' },
    { level: 2, lessonId: 'lesson_004' },
    { level: 2, lessonId: 'lesson_005' },
    { level: 2, lessonId: 'lesson_009' },
    { level: 2, lessonId: 'lesson_010' },
    { level: 3, lessonId: 'lesson_007' },
    { level: 3, lessonId: 'lesson_008' },
    { level: 3, lessonId: 'lesson_010' },
    { level: 3, lessonId: 'lesson_015' },
  ],
};

const SKILL_TIE_BREAK_PRIORITY: Record<string, number> = {
  variables: 10,
  loops: 8,
  functions: 7,
  conditionals: 6,
  strings: 5,
  lists: 4,
};

function normalizeCompletedKeys(completedLessonIds: string[]): Set<string> {
  const set = new Set<string>();
  for (const id of completedLessonIds) {
    if (typeof id !== 'string' || id.length === 0) continue;
    set.add(normalizeProgressLessonKey(id));
  }
  return set;
}

function getNextSequentialLesson(
  completedKeys: Set<string>
): { level: number; lessonId: string } | null {
  const levels = Object.keys(LEVEL_LESSON_COUNTS)
    .map(Number)
    .sort((a, b) => a - b);
  for (const level of levels) {
    const total = getLessonCountForLevel(level);
    for (let i = 1; i <= total; i++) {
      const lessonId = `lesson_${i.toString().padStart(3, '0')}`;
      const key = getProgressLessonKey(level, lessonId);
      if (!completedKeys.has(key)) {
        return { level, lessonId };
      }
    }
  }
  return null;
}

function inferSkillFromError(error: ErrorNotebookEntry): string | null {
  const code = error.code.toLowerCase();
  const message = error.message.toLowerCase();
  const haystack = `${code} ${message}`;

  if (/\bfor\b|\bwhile\b|\brange\b/.test(haystack)) return 'loops';
  if (/\bdef\b/.test(haystack)) return 'functions';
  if (/\bif\b|\belse\b|\belif\b/.test(haystack)) return 'conditionals';
  if (/\[|\]|\bappend\b|\bpop\b|\bremove\b|\bsort\b/.test(haystack)) return 'lists';
  if (code.includes("'") || code.includes('"') || /string|quote/.test(message)) return 'strings';
  if (/=/.test(code)) return 'variables';
  return null;
}

function aggregateSkillCounts(errors: ErrorNotebookEntry[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const error of errors) {
    const skill = inferSkillFromError(error);
    if (!skill) continue;
    counts.set(skill, (counts.get(skill) ?? 0) + error.count);
  }
  return counts;
}

function rankSkillsByErrors(counts: Map<string, number>): string[] {
  return Array.from(counts.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return (SKILL_TIE_BREAK_PRIORITY[b[0]] ?? 0) - (SKILL_TIE_BREAK_PRIORITY[a[0]] ?? 0);
    })
    .map(([skill]) => skill);
}

function findLessonForSkills(
  skills: string[],
  completedKeys: Set<string>
): { skill: string; level: number; lessonId: string } | null {
  for (const skill of skills) {
    const lessons = LEVEL_SKILL_LESSONS[skill];
    if (!lessons || lessons.length === 0) continue;
    for (const { level, lessonId } of lessons) {
      const key = getProgressLessonKey(level, lessonId);
      if (!completedKeys.has(key)) {
        return { skill, level, lessonId };
      }
    }
  }
  return null;
}

function averageScore(skillScores: Record<string, number>): number {
  const scores = Object.values(skillScores);
  if (scores.length === 0) return 0;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

function totalErrorCount(errors: ErrorNotebookEntry[]): number {
  return errors.reduce((sum, e) => sum + e.count, 0);
}

function isExcelling(skillScores: Record<string, number>, errors: ErrorNotebookEntry[]): boolean {
  const scores = Object.values(skillScores);
  if (scores.length < 2) return false;
  return averageScore(skillScores) >= 80 && totalErrorCount(errors) < 3;
}

function isStruggling(skillScores: Record<string, number>, errors: ErrorNotebookEntry[]): boolean {
  return averageScore(skillScores) < 50 || totalErrorCount(errors) > 5;
}

export interface Recommendation {
  nextLessonId: string;
  nextLessonLevel: number;
  reason: string;
}

export function recommendNextLesson(
  completedLessonIds: string[],
  skillScores: Record<string, number>,
  recentErrors: ErrorNotebookEntry[]
): Recommendation {
  const completedKeys = normalizeCompletedKeys(completedLessonIds);
  const rankedSkills = rankSkillsByErrors(aggregateSkillCounts(recentErrors));
  const nextSequential = getNextSequentialLesson(completedKeys);

  if (completedKeys.size === 0) {
    const skillMatch = findLessonForSkills(rankedSkills, completedKeys);
    if (skillMatch) {
      return {
        nextLessonId: 'lesson_001',
        nextLessonLevel: 1,
        reason: `建议先练习 ${skillMatch.skill} —— 你最近在这个知识点上遇到了一些挑战！`,
      };
    }
    return {
      nextLessonId: 'lesson_001',
      nextLessonLevel: 1,
      reason: '开始你的Python学习之旅！从第一课开始：你好，世界！',
    };
  }

  if (nextSequential === null) {
    return {
      nextLessonId: 'lesson_001',
      nextLessonLevel: 1,
      reason: '全部课程已完成！建议复习错题本中的知识点，或从头开始巩固基础。',
    };
  }

  if (isStruggling(skillScores, recentErrors)) {
    const skillMatch = findLessonForSkills(rankedSkills, completedKeys);
    if (skillMatch) {
      return {
        nextLessonId: skillMatch.lessonId,
        nextLessonLevel: skillMatch.level,
        reason: `建议先练习 ${skillMatch.skill} —— 你最近在这个知识点上遇到了一些挑战！`,
      };
    }
    return {
      nextLessonId: nextSequential.lessonId,
      nextLessonLevel: nextSequential.level,
      reason: '建议按顺序继续学习，巩固已掌握的知识点。',
    };
  }

  if (isExcelling(skillScores, recentErrors)) {
    return {
      nextLessonId: nextSequential.lessonId,
      nextLessonLevel: nextSequential.level,
      reason: '太棒了！你的表现非常出色，可以挑战新的知识点了！',
    };
  }

  const skillMatch = findLessonForSkills(rankedSkills, completedKeys);
  if (skillMatch) {
    return {
      nextLessonId: skillMatch.lessonId,
      nextLessonLevel: skillMatch.level,
      reason: `建议练习 ${skillMatch.skill} —— 你最近在这个知识点上遇到了一些挑战！`,
    };
  }

  return {
    nextLessonId: nextSequential.lessonId,
    nextLessonLevel: nextSequential.level,
    reason: '按课程顺序继续学习，保持学习节奏！',
  };
}
