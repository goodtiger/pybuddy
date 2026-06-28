import { describe, expect, it } from 'vitest';
import type { Lesson, SemanticCheck, SemanticCheckType } from '@/types/lesson';
import type { LessonValidationResult } from './lesson-validation';
import {
  calculateHintLevel,
  generateBlockedTokenHint,
  generateHint,
  generateSemanticHint,
  generateTokenHint,
  analyzeStudentCode,
  type HintLevel,
} from './hint-generator';

// Mock lesson for testing
const createMockLesson = (overrides?: Partial<Lesson>): Lesson => ({
  id: 'lesson_001',
  level: 1,
  number: 1,
  title: 'Test Lesson',
  phase: 'block',
  objectives: ['Test objective'],
  story: 'Test story',
  blocks: { available: ['print', 'for'] },
  expected_code: 'print("hello")',
  visual: { type: 'text_output', expected_result: 'hello' },
  hints: ['First hint', 'Second hint', 'Third hint'],
  validation: {
    must_contain: ['print'],
    must_not_contain: [],
    run_test: false,
    output_contains: ['hello'],
  },
  ...overrides,
});

// Mock validation result for testing
const createMockValidationResult = (overrides?: Partial<LessonValidationResult>): LessonValidationResult => ({
  passed: false,
  missingTokens: [],
  blockedTokens: [],
  message: 'Test message',
  stars: 1,
  ...overrides,
});

const SEMANTIC_CHECK_TYPES: readonly SemanticCheckType[] = [
  'has_for_loop',
  'has_while_loop',
  'has_function_def',
  'has_if_statement',
  'uses_variable',
  'has_function_call',
];

describe('hint-generator', () => {
  describe('generateSemanticHint', () => {
    it.each(SEMANTIC_CHECK_TYPES)('returns a non-empty vague hint for %s at level 1', (type) => {
      const check: SemanticCheck = { type };
      const result = generateSemanticHint(check, 1);

      expect(result.hint).toBeTruthy();
      expect(result.hintLevel).toBe(1);
    });

    it('returns the required vague message for has_for_loop at level 1', () => {
      const result = generateSemanticHint({ type: 'has_for_loop' }, 1);
      expect(result.hint).toBe('Try using a `for` loop to repeat something multiple times.');
    });

    it('returns the required vague message for has_while_loop at level 1', () => {
      const result = generateSemanticHint({ type: 'has_while_loop' }, 1);
      expect(result.hint).toBe('A `while` loop might help you repeat until a condition changes.');
    });

    it('returns the required vague message for has_function_def at level 1', () => {
      const result = generateSemanticHint({ type: 'has_function_def' }, 1);
      expect(result.hint).toBe('Can you define your own function with `def`?');
    });

    it('returns the required vague message for has_if_statement at level 1', () => {
      const result = generateSemanticHint({ type: 'has_if_statement' }, 1);
      expect(result.hint).toBe('What if you used `if` to make a decision?');
    });

    it('returns the required vague message for uses_variable at level 1', () => {
      const result = generateSemanticHint({ type: 'uses_variable' }, 1);
      expect(result.hint).toBe('You might need to save a value in a variable first.');
    });

    it('returns the required vague message for has_function_call at level 1', () => {
      const result = generateSemanticHint({ type: 'has_function_call' }, 1);
      expect(result.hint).toBe('Try calling a function like `print()` or `range()`.');
    });

    it('renders a level-2 message when requested', () => {
      const result = generateSemanticHint({ type: 'has_for_loop' }, 2);
      expect(result.hintLevel).toBe(2);
      expect(result.hint).toContain('for');
    });

    it('renders a level-3 message with a code example when requested', () => {
      const result = generateSemanticHint({ type: 'has_for_loop' }, 3);
      expect(result.hintLevel).toBe(3);
      expect(result.hint).toContain('for i in range(3):');
    });

    it('promotes to at least level 2 when a target is provided', () => {
      const result = generateSemanticHint({ type: 'has_function_call', target: 'print' }, 1);
      expect(result.hintLevel).toBe(2);
      expect(result.hint).toContain('parentheses');
    });

    it('promotes to level 3 when a target is provided at level 3', () => {
      const result = generateSemanticHint({ type: 'uses_variable', target: 'score' }, 3);
      expect(result.hintLevel).toBe(3);
      expect(result.hint).toContain('score = 8');
    });
  });

  describe('generateTokenHint', () => {
    it('returns level 2 by default for a simple missing token', () => {
      const result = generateTokenHint('print');
      expect(result.hintLevel).toBe(2);
      expect(result.hint).toContain('print');
    });

    it('returns level 3 for a complex for-loop token', () => {
      const result = generateTokenHint('for i in range(3):');
      expect(result.hintLevel).toBe(3);
      expect(result.hint).toContain('for i in range(3):');
    });

    it('returns level 3 for an import token', () => {
      const result = generateTokenHint('import turtle');
      expect(result.hintLevel).toBe(3);
      expect(result.hint).toContain('import turtle');
    });

    it('returns level 3 for a def token', () => {
      const result = generateTokenHint('def my_function():');
      expect(result.hintLevel).toBe(3);
      expect(result.hint).toContain('def my_function():');
    });
  });

  describe('generateBlockedTokenHint', () => {
    it('mentions the blocked token and discourages its use', () => {
      const result = generateBlockedTokenHint('while');
      expect(result.hint).toContain('while');
      expect(result.hintLevel).toBe(2);
    });
  });

  describe('calculateHintLevel', () => {
    it('progresses from level 1 to 2', () => {
      const result = calculateHintLevel(1, undefined, []);
      expect(result).toBe(2);
    });

    it('progresses from level 2 to 3', () => {
      const result = calculateHintLevel(2, undefined, []);
      expect(result).toBe(3);
    });

    it('stays at 3 (maximum)', () => {
      const result = calculateHintLevel(3, undefined, []);
      expect(result).toBe(3);
    });

    it('progresses with semantic failures present', () => {
      const semanticFailures: readonly SemanticCheck[] = [{ type: 'has_for_loop' }];
      const result = calculateHintLevel(1, semanticFailures, []);
      expect(result).toBe(2);
    });

    it('progresses with missing tokens present', () => {
      const result = calculateHintLevel(1, undefined, ['print']);
      expect(result).toBe(2);
    });
  });

  describe('generateHint', () => {
    it('returns null when validation passed', () => {
      const lesson = createMockLesson();
      const validation = createMockValidationResult({ passed: true });

      const result = generateHint('print("hello")', lesson, validation);

      expect(result).toBeNull();
    });

    it('returns null when there are no failures, no missing tokens, and no hints', () => {
      const lesson = createMockLesson({ hints: [] });
      const validation = createMockValidationResult({
        missingTokens: [],
        blockedTokens: [],
      });

      const result = generateHint('print("hello")', lesson, validation);

      expect(result).toBeNull();
    });

    it('generates a hint for a semantic failure at the default level 1', () => {
      const lesson = createMockLesson();
      const validation = createMockValidationResult({
        semanticFailures: [{ check: { type: 'has_for_loop' }, passed: false }],
      });

      const result = generateHint('print("hello")', lesson, validation);

      expect(result).not.toBeNull();
      expect(result?.hintLevel).toBe(1);
      expect(result?.hint).toBe('Try using a `for` loop to repeat something multiple times.');
    });

    it('progresses to level 2 when requestedLevel is 2', () => {
      const lesson = createMockLesson();
      const validation = createMockValidationResult({
        semanticFailures: [{ check: { type: 'has_for_loop' }, passed: false }],
      });

      const result = generateHint('print("hello")', lesson, validation, { requestedLevel: 2 });

      expect(result?.hintLevel).toBe(2);
      expect(result?.hint).toContain('for');
    });

    it('generates a hint for missing tokens', () => {
      const lesson = createMockLesson();
      const validation = createMockValidationResult({
        missingTokens: ['print'],
      });

      const result = generateHint('', lesson, validation);

      expect(result).not.toBeNull();
      expect(result?.hint).toContain('print');
    });

    it('generates a hint for blocked tokens', () => {
      const lesson = createMockLesson();
      const validation = createMockValidationResult({
        blockedTokens: ['while'],
      });

      const result = generateHint('while True: pass', lesson, validation);

      expect(result).not.toBeNull();
      expect(result?.hint).toContain('while');
    });

    it('falls back to lesson hints when nothing else applies', () => {
      const lesson = createMockLesson();
      const validation = createMockValidationResult({
        missingTokens: [],
        blockedTokens: [],
      });

      const result = generateHint('print("hello")', lesson, validation);

      expect(result).not.toBeNull();
      expect(result?.hint).toBe(lesson.hints[0]);
    });

    it('prefers targeted semantic failures when multiple are present', () => {
      const lesson = createMockLesson();
      const validation = createMockValidationResult({
        semanticFailures: [
          { check: { type: 'has_for_loop' }, passed: false },
          { check: { type: 'has_function_call', target: 'print' }, passed: false },
        ],
      });

      const result = generateHint('', lesson, validation, { requestedLevel: 1 });

      // Targeted check promotes the level to at least 2.
      expect(result?.hintLevel).toBe(2);
      expect(result?.hint).toContain('print');
    });
  });

  describe('analyzeStudentCode', () => {
    it('detects a for loop in the student code', () => {
      const code = 'for i in range(3):\n    print(i)';
      const result = analyzeStudentCode(code);

      expect(result.summary.hasForLoop).toBe(true);
    });

    it('detects a while loop in the student code', () => {
      const code = 'count = 0\nwhile count < 3:\n    count = count + 1';
      const result = analyzeStudentCode(code);

      expect(result.summary.hasWhileLoop).toBe(true);
    });

    it('detects an if statement in the student code', () => {
      const code = 'score = 8\nif score >= 6:\n    print("pass")';
      const result = analyzeStudentCode(code);

      expect(result.summary.hasIfStatement).toBe(true);
    });

    it('detects a function definition in the student code', () => {
      const code = 'def draw_square(size):\n    print(size)';
      const result = analyzeStudentCode(code);

      expect(result.summary.functionDefs.has('draw_square')).toBe(true);
    });

    it('detects a function call in the student code', () => {
      const code = 'print("hello")';
      const result = analyzeStudentCode(code);

      expect(result.summary.functionCalls.has('print')).toBe(true);
    });
  });

  describe('HintLevel type', () => {
    it('only allows 1, 2, or 3', () => {
      const levels: HintLevel[] = [1, 2, 3];
      expect(levels).toHaveLength(3);
    });
  });
});
