import type { Lesson } from '@/types/lesson';
import {
  getProgressLessonKey,
  normalizeProgressLessonKey,
} from './course-constants';

/**
 * Skill categories that can be assessed from completed lessons
 */
export type SkillCategory = 'variables' | 'loops' | 'functions' | 'conditionals' | 'strings' | 'lists';

/**
 * Skill metadata for each category
 */
export interface SkillMetadata {
  id: SkillCategory;
  name: string;
  description: string;
}

/**
 * Skill definitions with their Chinese names and descriptions
 */
export const SKILL_DEFINITIONS: Record<SkillCategory, SkillMetadata> = {
  variables: {
    id: 'variables',
    name: '变量',
    description: '使用变量存储和操作数据',
  },
  loops: {
    id: 'loops',
    name: '循环',
    description: '使用 for/while 循环重复执行代码',
  },
  functions: {
    id: 'functions',
    name: '函数',
    description: '定义和调用函数来组织代码',
  },
  conditionals: {
    id: 'conditionals',
    name: '条件',
    description: '使用 if/else 进行条件判断',
  },
  strings: {
    id: 'strings',
    name: '字符串',
    description: '处理和操作文本字符串',
  },
  lists: {
    id: 'lists',
    name: '列表',
    description: '使用列表存储和操作多个项目',
  },
};

const LESSON_SKILL_MAPPING: Record<string, SkillCategory[]> = {
  [getProgressLessonKey(1, 'lesson_001')]: ['variables'],
  [getProgressLessonKey(1, 'lesson_002')]: ['variables'],
  [getProgressLessonKey(1, 'lesson_003')]: ['variables'],
  [getProgressLessonKey(1, 'lesson_004')]: ['loops'],
  [getProgressLessonKey(1, 'lesson_005')]: ['loops'],
  [getProgressLessonKey(1, 'lesson_006')]: ['loops'],
  [getProgressLessonKey(1, 'lesson_007')]: ['loops'],
  [getProgressLessonKey(1, 'lesson_008')]: ['loops'],
  [getProgressLessonKey(1, 'lesson_009')]: ['loops'],
  [getProgressLessonKey(1, 'lesson_010')]: ['loops'],
  [getProgressLessonKey(1, 'lesson_011')]: ['strings'],
  [getProgressLessonKey(1, 'lesson_012')]: ['loops'],
  [getProgressLessonKey(1, 'lesson_013')]: ['functions'],
  [getProgressLessonKey(1, 'lesson_014')]: ['functions'],
  [getProgressLessonKey(1, 'lesson_015')]: ['functions'],
  [getProgressLessonKey(2, 'lesson_001')]: ['conditionals'],
  [getProgressLessonKey(2, 'lesson_002')]: ['conditionals'],
  [getProgressLessonKey(2, 'lesson_003')]: ['lists'],
  [getProgressLessonKey(2, 'lesson_004')]: ['lists'],
  [getProgressLessonKey(2, 'lesson_005')]: ['loops', 'lists'],
  [getProgressLessonKey(2, 'lesson_006')]: ['functions'],
  [getProgressLessonKey(2, 'lesson_007')]: ['functions'],
  [getProgressLessonKey(2, 'lesson_008')]: ['conditionals'],
  [getProgressLessonKey(2, 'lesson_009')]: ['loops', 'lists'],
  [getProgressLessonKey(2, 'lesson_010')]: ['functions', 'lists'],
  [getProgressLessonKey(2, 'lesson_011')]: ['conditionals'],
  [getProgressLessonKey(2, 'lesson_012')]: ['functions', 'loops'],
  [getProgressLessonKey(3, 'lesson_001')]: ['loops'],
  [getProgressLessonKey(3, 'lesson_002')]: ['loops'],
  [getProgressLessonKey(3, 'lesson_003')]: ['strings'],
  [getProgressLessonKey(3, 'lesson_004')]: ['conditionals'],
  [getProgressLessonKey(3, 'lesson_005')]: ['strings'],
  [getProgressLessonKey(3, 'lesson_006')]: ['strings'],
  [getProgressLessonKey(3, 'lesson_007')]: ['lists'],
  [getProgressLessonKey(3, 'lesson_008')]: ['lists'],
  [getProgressLessonKey(3, 'lesson_009')]: ['strings'],
  [getProgressLessonKey(3, 'lesson_010')]: ['strings', 'lists'],
  [getProgressLessonKey(3, 'lesson_011')]: ['loops'],
  [getProgressLessonKey(3, 'lesson_012')]: ['functions'],
  [getProgressLessonKey(3, 'lesson_013')]: ['conditionals'],
  [getProgressLessonKey(3, 'lesson_014')]: ['functions'],
  [getProgressLessonKey(3, 'lesson_015')]: ['functions', 'lists'],
};

/**
 * Check if a lesson's expected code contains patterns for a specific skill
 */
function checkSkillInCode(code: string, skill: SkillCategory): boolean {
  const codeLower = code.toLowerCase();

  switch (skill) {
    case 'variables':
      // Variables: assignment with =, variable names
      return /(\w+)\s*=\s*|let\s+\w+|const\s+\w+|var\s+\w+/.test(code);

    case 'loops':
      // Loops: for, while, range
      return /for\s+\w+\s+in\s+|while\s+|range\s*\(/.test(code);

    case 'functions':
      // Functions: def, function call with parentheses
      return /def\s+\w+\s*\(|\w+\s*\([^)]*\)\s*=\s*|function\s+\w+/.test(code);

    case 'conditionals':
      // Conditionals: if, else, elif
      return /if\s+|else\s*[:\s]|elif\s+/.test(code);

    case 'strings':
      // Strings: quotes, string methods
      return /['"][^'"]*['"]|\.strip\(|\.lower\(|\.upper\(|\.replace\(|\.format\(|f['"]/.test(code);

    case 'lists':
      // Lists: square brackets, list methods
      return /\[.*\]|\.append\(|\.pop\(|\.remove\(|\.sort\(|\.count\(|list\s*\(/.test(code);

    default:
      return false;
  }
}

/**
 * Extract skills from a lesson based on its metadata and code
 */
export function extractSkillsFromLesson(lesson: Lesson): SkillCategory[] {
  const skills: SkillCategory[] = [];

  if (skills.length === 0) {
    for (const skill of Object.keys(SKILL_DEFINITIONS) as SkillCategory[]) {
      if (lesson.expected_code && checkSkillInCode(lesson.expected_code, skill)) {
        skills.push(skill);
      }
    }
  }

  if (skills.length === 0) {
    const key = getProgressLessonKey(lesson.level, lesson.id);
    if (key in LESSON_SKILL_MAPPING) {
      return LESSON_SKILL_MAPPING[key];
    }
  }

  return skills;
}

/**
 * Calculate skill scores based on completed lessons
 * @param completedLessonIds Array of completed lesson IDs (canonical `level_N:lesson_NNN` form preferred; bare `lesson_NNN` is treated as Level 1)
 * @returns Record mapping skill names to scores (0-100)
 */
export function calculateSkillScores(completedLessonIds: string[]): Record<string, number> {
  const scores: Record<string, number> = {};

  for (const skill of Object.keys(SKILL_DEFINITIONS) as SkillCategory[]) {
    scores[SKILL_DEFINITIONS[skill].name] = 0;
  }

  const skillLessonCount: Record<string, number> = {};
  const skillCompletedCount: Record<string, number> = {};

  for (const skill of Object.keys(SKILL_DEFINITIONS) as SkillCategory[]) {
    skillLessonCount[SKILL_DEFINITIONS[skill].name] = 0;
    skillCompletedCount[SKILL_DEFINITIONS[skill].name] = 0;
  }

  for (const lessonKey of Object.keys(LESSON_SKILL_MAPPING)) {
    const skills = LESSON_SKILL_MAPPING[lessonKey];
    for (const skill of skills) {
      const skillName = SKILL_DEFINITIONS[skill].name;
      skillLessonCount[skillName]++;
    }
  }

  const uniqueLessonKeys = new Set<string>();
  for (const lessonId of completedLessonIds) {
    if (typeof lessonId !== 'string' || lessonId.length === 0) continue;
    uniqueLessonKeys.add(normalizeProgressLessonKey(lessonId));
  }

  uniqueLessonKeys.forEach((lessonKey) => {
    const skills = LESSON_SKILL_MAPPING[lessonKey] || [];
    for (const skill of skills) {
      const skillName = SKILL_DEFINITIONS[skill].name;
      skillCompletedCount[skillName]++;
    }
  });

  for (const skillName of Object.keys(skillLessonCount)) {
    const total = skillLessonCount[skillName];
    const completed = skillCompletedCount[skillName];

    if (total > 0) {
      scores[skillName] = Math.min(100, Math.round((completed / total) * 100));
    } else {
      scores[skillName] = 0;
    }
  }

  return scores;
}

/**
 * Get skill data for the radar chart
 */
export function getSkillChartData(completedLessonIds: string[]) {
  const scores = calculateSkillScores(completedLessonIds);

  return Object.entries(SKILL_DEFINITIONS).map(([skillId, metadata]) => ({
    id: skillId,
    name: metadata.name,
    score: scores[metadata.name] ?? 0,
    description: metadata.description,
  }));
}
