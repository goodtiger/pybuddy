import { describe, it, expect } from 'vitest';
import { recommendNextLesson, SKILL_LESSON_MAPPING } from './recommender';
import { getProgressLessonKey } from './course-constants';

describe('recommender', () => {
  describe('SKILL_LESSON_MAPPING', () => {
    it('should have correct mapping for variables', () => {
      expect(SKILL_LESSON_MAPPING.variables).toEqual(['lesson_001', 'lesson_002', 'lesson_003']);
    });

    it('should have correct mapping for loops', () => {
      expect(SKILL_LESSON_MAPPING.loops).toEqual(['lesson_004', 'lesson_005', 'lesson_006']);
    });

    it('should have correct mapping for strings', () => {
      expect(SKILL_LESSON_MAPPING.strings).toEqual(['lesson_011', 'lesson_012']);
    });

    it('should have empty mapping for level-2-only skills', () => {
      expect(SKILL_LESSON_MAPPING.conditionals).toEqual([]);
      expect(SKILL_LESSON_MAPPING.lists).toEqual([]);
    });

    it('should have correct mapping for functions', () => {
      expect(SKILL_LESSON_MAPPING.functions).toEqual(['lesson_013', 'lesson_014', 'lesson_015']);
    });
  });

  describe('recommendNextLesson', () => {
    describe('edge cases', () => {
      it('should recommend lesson_001 when no lessons completed', () => {
        const result = recommendNextLesson([], {}, []);
        expect(result.nextLessonId).toBe('lesson_001');
        expect(result.reason).toContain('开始你的Python学习之旅');
      });

      it('should advance to Level 2 lesson_001 after finishing all Level 1 lessons', () => {
        const completedLessons = Array.from({ length: 15 }, (_, i) =>
          getProgressLessonKey(1, `lesson_${(i + 1).toString().padStart(3, '0')}`)
        );
        const result = recommendNextLesson(completedLessons, { 变量: 100, 循环: 100, 函数: 100 }, []);
        expect(result.nextLessonId).toBe('lesson_001');
        expect(result.nextLessonLevel).toBe(2);
      });

      it('should recommend review when every level is complete', () => {
        const allLevels = [
          ...Array.from({ length: 15 }, (_, i) => getProgressLessonKey(1, `lesson_${(i + 1).toString().padStart(3, '0')}`)),
          ...Array.from({ length: 12 }, (_, i) => getProgressLessonKey(2, `lesson_${(i + 1).toString().padStart(3, '0')}`)),
          ...Array.from({ length: 15 }, (_, i) => getProgressLessonKey(3, `lesson_${(i + 1).toString().padStart(3, '0')}`)),
        ];
        const result = recommendNextLesson(allLevels, { 变量: 100, 循环: 100, 函数: 100 }, []);
        expect(result.nextLessonId).toBe('lesson_001');
        expect(result.nextLessonLevel).toBe(1);
        expect(result.reason).toContain('全部课程已完成');
      });
    });

    describe('level-aware progress', () => {
      it('treats level_1:lesson_001 and level_3:lesson_001 as distinct progress', () => {
        const onlyLevel3 = recommendNextLesson([getProgressLessonKey(3, 'lesson_001')], {}, []);
        expect(onlyLevel3.nextLessonId).toBe('lesson_001');
        expect(onlyLevel3.nextLessonLevel).toBe(1);
      });

      it('routes struggling Level 3 students to a Level 3 conditionals lesson', () => {
        const completedLevel123 = [
          ...Array.from({ length: 15 }, (_, i) => getProgressLessonKey(1, `lesson_${(i + 1).toString().padStart(3, '0')}`)),
          ...Array.from({ length: 12 }, (_, i) => getProgressLessonKey(2, `lesson_${(i + 1).toString().padStart(3, '0')}`)),
          getProgressLessonKey(3, 'lesson_001'),
          getProgressLessonKey(3, 'lesson_002'),
          getProgressLessonKey(3, 'lesson_003'),
        ];
        const errors = [
          {
            id: 'err-1',
            lessonId: getProgressLessonKey(3, 'lesson_004'),
            code: 'if guess == secret',
            errorType: 'SyntaxError',
            message: 'invalid syntax in if statement',
            timestamp: Date.now(),
            count: 5,
          },
        ];
        const result = recommendNextLesson(completedLevel123, { 变量: 40, 循环: 30, 函数: 20 }, errors);
        expect(result.nextLessonLevel).toBe(3);
        expect(result.nextLessonId).toBe('lesson_004');
      });
    });

    describe('sequential recommendation', () => {
      it('should recommend next sequential lesson when no errors', () => {
        const result = recommendNextLesson(['lesson_001'], { 变量: 100 }, []);
        expect(result.nextLessonId).toBe('lesson_002');
        expect(result.reason).toContain('按课程顺序继续学习');
      });

      it('should recommend next sequential lesson when student is excelling', () => {
        const result = recommendNextLesson(
          ['lesson_001', 'lesson_002'],
          { 变量: 100, 循环: 90 },
          [] // No errors
        );
        expect(result.nextLessonId).toBe('lesson_003');
        expect(result.reason).toContain('太棒了');
      });
    });

    describe('skill-based recommendation', () => {
      it('should recommend skill-practice lesson when errors exist', () => {
        const errors = [
          {
            id: 'error-1',
            lessonId: 'lesson_004',
            code: 'for i in range(5)',
            errorType: 'SyntaxError',
            message: 'Syntax error in for loop',
            timestamp: Date.now(),
            count: 3,
          },
        ];
        
        const result = recommendNextLesson(['lesson_001', 'lesson_002', 'lesson_003'], { 变量: 100, 循环: 50 }, errors);
        expect(result.nextLessonId).toBe('lesson_004');
        expect(result.reason).toContain('练习 loops');
      });

      it('should recommend skill-practice lesson for variables when errors in variables', () => {
        const errors = [
          {
            id: 'error-1',
            lessonId: 'lesson_001',
            code: 'x = 5',
            errorType: 'NameError',
            message: 'name x is not defined',
            timestamp: Date.now(),
            count: 2,
          },
        ];
        
        const result = recommendNextLesson(['lesson_001'], { 变量: 30, 循环: 0 }, errors);
        expect(result.nextLessonId).toBe('lesson_002');
        expect(result.reason).toContain('练习 variables');
      });
    });

    describe('struggling student', () => {
      it('should recommend review lesson when struggling (many errors)', () => {
        const errors = [
          {
            id: 'error-1',
            lessonId: 'lesson_001',
            code: 'print("hello")',
            errorType: 'SyntaxError',
            message: 'Syntax error',
            timestamp: Date.now(),
            count: 3,
          },
          {
            id: 'error-2',
            lessonId: 'lesson_002',
            code: 'x = 5',
            errorType: 'NameError',
            message: 'Name error',
            timestamp: Date.now(),
            count: 3,
          },
        ];
        
        const result = recommendNextLesson(['lesson_001'], { 变量: 40, 循环: 30 }, errors);
        expect(result.nextLessonId).toBe('lesson_002');
        expect(result.reason).toContain('建议先练习');
      });

      it('should recommend review lesson when struggling (low scores)', () => {
        const errors = [
          {
            id: 'error-1',
            lessonId: 'lesson_004',
            code: 'for i in range(5)',
            errorType: 'SyntaxError',
            message: 'Syntax error',
            timestamp: Date.now(),
            count: 1,
          },
        ];
        
        const result = recommendNextLesson(['lesson_001', 'lesson_002', 'lesson_003'], { 变量: 30, 循环: 20 }, errors);
        expect(result.nextLessonId).toBe('lesson_004');
        expect(result.reason).toContain('建议先练习');
      });
    });

    describe('excelling student', () => {
      it('should recommend next new concept when excelling', () => {
        const result = recommendNextLesson(
          ['lesson_001', 'lesson_002', 'lesson_003', 'lesson_004', 'lesson_005'],
          { 变量: 100, 循环: 95 },
          [] // No errors
        );
        expect(result.nextLessonId).toBe('lesson_006');
        expect(result.reason).toContain('太棒了');
      });
    });

    describe('complex scenarios', () => {
      it('should handle mixed skill errors', () => {
        const errors = [
          {
            id: 'error-1',
            lessonId: 'lesson_001',
            code: 'x = 5',
            errorType: 'NameError',
            message: 'Name error',
            timestamp: Date.now(),
            count: 5,
          },
          {
            id: 'error-2',
            lessonId: 'lesson_004',
            code: 'for i in range(5)',
            errorType: 'SyntaxError',
            message: 'Syntax error',
            timestamp: Date.now(),
            count: 3,
          },
        ];
        
        const result = recommendNextLesson(['lesson_001', 'lesson_002'], { 变量: 60, 循环: 50 }, errors);
        // Should recommend the skill with highest error count (variables with 5)
        expect(result.nextLessonId).toBe('lesson_003');
        expect(result.reason).toContain('练习 variables');
      });

      it('should skip completed lessons in skill mapping', () => {
        const errors = [
          {
            id: 'error-1',
            lessonId: 'lesson_004',
            code: 'for i in range(5)',
            errorType: 'SyntaxError',
            message: 'Syntax error',
            timestamp: Date.now(),
            count: 3,
          },
        ];
        
        // lesson_004 and lesson_005 are completed, should recommend lesson_006
        const result = recommendNextLesson(
          ['lesson_001', 'lesson_002', 'lesson_003', 'lesson_004', 'lesson_005'],
          { 变量: 100, 循环: 50 },
          errors
        );
        expect(result.nextLessonId).toBe('lesson_006');
        expect(result.reason).toContain('练习 loops');
      });
    });
  });
});
