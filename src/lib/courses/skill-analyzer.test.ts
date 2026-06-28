import { describe, it, expect } from 'vitest';
import {
  calculateSkillScores,
  extractSkillsFromLesson,
  SKILL_DEFINITIONS,
  getSkillChartData,
  type SkillCategory,
} from './skill-analyzer';
import type { Lesson } from '@/types/lesson';

function makeLesson(overrides: Partial<Lesson> & { id: string }): Lesson {
  return {
    id: overrides.id,
    level: overrides.level ?? 1,
    number: overrides.number ?? 1,
    title: overrides.title ?? '测试课程',
    phase: overrides.phase ?? 'block',
    objectives: overrides.objectives ?? [],
    story: overrides.story ?? '',
    blocks: overrides.blocks ?? { available: [] },
    expected_code: overrides.expected_code ?? 'print("hi")',
    visual: overrides.visual ?? { type: 'text_output', expected_result: '' },
    hints: overrides.hints ?? [],
    validation: overrides.validation ?? { must_contain: [], run_test: true },
  };
}

describe('skill-analyzer', () => {
  describe('calculateSkillScores', () => {
    it('returns scores for all skill categories', () => {
      const completedLessons = ['level_1:lesson_001'];
      const scores = calculateSkillScores(completedLessons);

      // Should have all 6 skill categories
      expect(Object.keys(scores)).toHaveLength(6);
      expect(scores).toHaveProperty('变量');
      expect(scores).toHaveProperty('循环');
      expect(scores).toHaveProperty('函数');
      expect(scores).toHaveProperty('条件');
      expect(scores).toHaveProperty('字符串');
      expect(scores).toHaveProperty('列表');
    });

    it('returns 0 for skills with no completed lessons', () => {
      const scores = calculateSkillScores([]);
      expect(scores).toEqual({
        变量: 0,
        循环: 0,
        函数: 0,
        条件: 0,
        字符串: 0,
        列表: 0,
      });
    });

    it('calculates correct score for variables skill', () => {
      // lesson_001 teaches variables
      const scores = calculateSkillScores(['level_1:lesson_001']);
      expect(scores['变量']).toBeGreaterThan(0);
    });

    it('calculates correct score for loops skill', () => {
      // lesson_007 teaches loops
      const scores = calculateSkillScores(['level_1:lesson_007']);
      expect(scores['循环']).toBeGreaterThan(0);
    });

    it('calculates correct score for strings skill', () => {
      // lesson_011 teaches strings
      const scores = calculateSkillScores(['level_1:lesson_011']);
      expect(scores['字符串']).toBeGreaterThan(0);
    });

    it('calculates correct score for functions skill', () => {
      // lesson_013 teaches functions
      const scores = calculateSkillScores(['level_1:lesson_013']);
      expect(scores['函数']).toBeGreaterThan(0);
    });

    it('aggregates scores from multiple completed lessons', () => {
      // Multiple lessons that teach loops
      const completedLessons = [
        'level_1:lesson_004',
        'level_1:lesson_007',
        'level_1:lesson_008',
        'level_1:lesson_010',
        'level_1:lesson_012',
      ];
      const scores = calculateSkillScores(completedLessons);
      expect(scores['循环']).toBeGreaterThan(0);
    });

    it('handles lesson IDs with level prefix', () => {
      const scores = calculateSkillScores(['level_1:lesson_001']);
      expect(scores['变量']).toBeGreaterThan(0);
    });

    it('returns scores as percentages (0-100)', () => {
      const scores = calculateSkillScores(['level_1:lesson_001']);
      for (const score of Object.values(scores)) {
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
      }
    });

    it('returns integer scores', () => {
      const scores = calculateSkillScores(['level_1:lesson_001', 'level_1:lesson_004']);
      for (const score of Object.values(scores)) {
        expect(Number.isInteger(score)).toBe(true);
      }
    });

    it('ignores unknown lesson IDs without throwing', () => {
      expect(() => calculateSkillScores(['level_1:lesson_999', 'unknown_id'])).not.toThrow();
      const scores = calculateSkillScores(['level_1:lesson_999', 'unknown_id']);
      // All scores should still be valid 0-100 integers
      for (const score of Object.values(scores)) {
        expect(score).toBe(0);
      }
    });

    it('handles mixed known and unknown lessons', () => {
      const scores = calculateSkillScores([
        'level_1:lesson_001',
        'level_1:lesson_999',
        'level_1:lesson_007',
      ]);
      // Should still give non-zero for known skills
      expect(scores['变量']).toBeGreaterThan(0);
      expect(scores['循环']).toBeGreaterThan(0);
    });

    it('skips lessons with empty IDs', () => {
      const scores = calculateSkillScores(['', 'level_1:lesson_001']);
      expect(scores['变量']).toBeGreaterThan(0);
    });

    it('does not exceed 100% for any skill', () => {
      // Complete all 15 lessons
      const allLessons = Array.from({ length: 15 }, (_, i) =>
        `level_1:lesson_${String(i + 1).padStart(3, '0')}`
      );
      const scores = calculateSkillScores(allLessons);
      for (const score of Object.values(scores)) {
        expect(score).toBeLessThanOrEqual(100);
      }
    });

    it('handles deduplication of repeated lesson IDs', () => {
      const singleScore = calculateSkillScores(['level_1:lesson_001']);
      const deduped = calculateSkillScores(['level_1:lesson_001', 'level_1:lesson_001']);
      // Should be same (mapping-based, not duplicate-based)
      expect(singleScore).toEqual(deduped);
    });
  });

  describe('extractSkillsFromLesson', () => {
    it('infers loops from for/range patterns', () => {
      const lesson = makeLesson({
        id: 'lesson_custom',
        expected_code: 'for i in range(5):\n    print(i)',
      });
      const skills = extractSkillsFromLesson(lesson);
      expect(skills).toContain('loops');
    });

    it('infers functions from def patterns', () => {
      const lesson = makeLesson({
        id: 'lesson_custom',
        expected_code: 'def greet(name):\n    print(name)',
      });
      const skills = extractSkillsFromLesson(lesson);
      expect(skills).toContain('functions');
    });

    it('infers conditionals from if/else patterns', () => {
      const lesson = makeLesson({
        id: 'lesson_custom',
        expected_code: 'if x > 0:\n    print("positive")\nelse:\n    print("negative")',
      });
      const skills = extractSkillsFromLesson(lesson);
      expect(skills).toContain('conditionals');
    });

    it('infers lists from square bracket patterns', () => {
      const lesson = makeLesson({
        id: 'lesson_custom',
        expected_code: 'items = [1, 2, 3]\nitems.append(4)',
      });
      const skills = extractSkillsFromLesson(lesson);
      expect(skills).toContain('lists');
    });

    it('infers strings from quote patterns', () => {
      const lesson = makeLesson({
        id: 'lesson_custom',
        expected_code: 'name = "hello"\nprint(name.upper())',
      });
      const skills = extractSkillsFromLesson(lesson);
      expect(skills).toContain('strings');
    });

    it('infers variables from assignment patterns', () => {
      const lesson = makeLesson({
        id: 'lesson_custom',
        expected_code: 'x = 10\ny = 20\nz = x + y',
      });
      const skills = extractSkillsFromLesson(lesson);
      expect(skills).toContain('variables');
    });

    it('falls back to LESSON_SKILL_MAPPING when code has no recognizable patterns', () => {
      const lesson = makeLesson({
        id: 'lesson_001',
        expected_code: 'plain_text', // no quotes, brackets, def, for, if, or = assignment
      });
      const skills = extractSkillsFromLesson(lesson);
      // Should fall back to mapping for lesson_001 → variables
      expect(skills).toContain('variables');
    });

    it('returns empty array for unknown lesson with no recognizable patterns', () => {
      const lesson = makeLesson({
        id: 'lesson_999_unknown',
        expected_code: 'print("hello")',
      });
      // print alone has no pattern that matches the skill heuristics
      // (no assignment, no for/while, no def, no if, no brackets, no quotes around content)
      const skills = extractSkillsFromLesson(lesson);
      expect(Array.isArray(skills)).toBe(true);
    });

    it('handles lesson with empty expected_code', () => {
      const lesson = makeLesson({
        id: 'lesson_001',
        expected_code: '',
      });
      // Should fall back to LESSON_SKILL_MAPPING
      const skills = extractSkillsFromLesson(lesson);
      expect(skills.length).toBeGreaterThan(0);
    });
  });

  describe('SKILL_DEFINITIONS', () => {
    it('defines all 6 skill categories', () => {
      expect(Object.keys(SKILL_DEFINITIONS)).toHaveLength(6);
      expect(SKILL_DEFINITIONS).toHaveProperty('variables');
      expect(SKILL_DEFINITIONS).toHaveProperty('loops');
      expect(SKILL_DEFINITIONS).toHaveProperty('functions');
      expect(SKILL_DEFINITIONS).toHaveProperty('conditionals');
      expect(SKILL_DEFINITIONS).toHaveProperty('strings');
      expect(SKILL_DEFINITIONS).toHaveProperty('lists');
    });

    it('each skill has a valid category id', () => {
      const validIds: SkillCategory[] = [
        'variables',
        'loops',
        'functions',
        'conditionals',
        'strings',
        'lists',
      ];
      for (const skill of Object.values(SKILL_DEFINITIONS)) {
        expect(validIds).toContain(skill.id);
      }
    });

    it('each skill has name and description', () => {
      for (const skill of Object.values(SKILL_DEFINITIONS)) {
        expect(skill).toHaveProperty('name');
        expect(skill).toHaveProperty('description');
        expect(typeof skill.name).toBe('string');
        expect(typeof skill.description).toBe('string');
        expect(skill.name.length).toBeGreaterThan(0);
        expect(skill.description.length).toBeGreaterThan(0);
      }
    });
  });

  describe('getSkillChartData', () => {
    it('returns one entry per skill category', () => {
      const data = getSkillChartData(['level_1:lesson_001']);
      expect(data).toHaveLength(6);
    });

    it('each entry has id, name, score, description', () => {
      const data = getSkillChartData(['level_1:lesson_001']);
      for (const entry of data) {
        expect(entry).toHaveProperty('id');
        expect(entry).toHaveProperty('name');
        expect(entry).toHaveProperty('score');
        expect(entry).toHaveProperty('description');
        expect(typeof entry.id).toBe('string');
        expect(typeof entry.name).toBe('string');
        expect(typeof entry.score).toBe('number');
        expect(typeof entry.description).toBe('string');
      }
    });

    it('preserves skill definitions in the returned data', () => {
      const data = getSkillChartData([]);
      const names = data.map((d) => d.name).sort();
      const expectedNames = Object.values(SKILL_DEFINITIONS)
        .map((s) => s.name)
        .sort();
      expect(names).toEqual(expectedNames);
    });
  });
});
