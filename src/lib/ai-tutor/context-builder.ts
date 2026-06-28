import fs from 'fs';
import path from 'path';
import type { Lesson } from '@/types/lesson';

const COURSES_ROOT = path.join(process.cwd(), 'public', 'courses');

/**
 * Loads a lesson JSON file from the public courses directory.
 * Throws an Error with a clear message when the lesson is not found
 * or the JSON cannot be parsed.
 *
 * @param lessonId - The lesson ID (e.g., "lesson_001")
 * @param level - The course level directory (default: "level-1")
 */
export function loadLesson(lessonId: string, level: string = 'level-1'): Lesson {
  const candidates = [
    path.join(COURSES_ROOT, level, `${lessonId}.json`),
    path.join(process.cwd(), 'public', 'courses', level, `${lessonId}.json`),
  ];

  for (const candidate of candidates) {
    try {
      const raw = fs.readFileSync(candidate, 'utf-8');
      const parsed = JSON.parse(raw) as Lesson;
      return parsed;
    } catch (error) {
      // Try next candidate. ENOENT and SyntaxError are the only "try next" cases —
      // permission errors bubble up.
      const isFsError = error instanceof Error && 'code' in error;
      const isMissing = isFsError && (error as NodeJS.ErrnoException).code === 'ENOENT';
      if (!isMissing && !(error instanceof SyntaxError)) {
        throw error;
      }
    }
  }

  throw new Error(
    `Lesson not found: ${lessonId} (searched level-1 for ${lessonId}.json)`
  );
}

/**
 * Builds course context for the AI tutor based on lesson ID and student code.
 *
 * @param lessonId - The ID of the lesson (e.g., "lesson_001")
 * @param studentCode - Optional current code written by the student
 * @returns Object containing systemContext and lessonContext
 */
export function buildCourseContext(
  lessonId: string,
  studentCode?: string
): { systemContext: string; lessonContext: string } {
  const lesson = loadLesson(lessonId);
  const objectives = lesson.objectives;
  const keyConcepts = objectives.join('；');

  const lessonContext = [
    `课程：${lesson.title}`,
    `学习目标：${objectives.join('；')}`,
    `课程描述：${lesson.story}`,
    studentCode ? `当前代码：\n${studentCode}` : '当前代码：(无)',
  ].join('\n\n');

  const systemContext = [
    `你正在辅导孩子学习 ${lesson.title} 这节课。`,
    `本节课的学习目标是：${keyConcepts}`,
    `关键概念：这节课将帮助孩子理解 Python 的基础概念和 ${objectives[0] || '相关编程知识'}`,
    studentCode ? `学生当前编写的代码：\n${studentCode}` : '学生尚未编写代码。',
  ].join('\n\n');

  return { systemContext, lessonContext };
}
