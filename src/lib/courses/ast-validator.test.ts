import { describe, expect, it } from 'vitest';
import type { SemanticCheck } from '@/types/lesson';
import { parsePython, runSemanticChecks } from './ast-validator';

type SemanticCheckCase = {
  readonly name: string;
  readonly code: string;
  readonly check: SemanticCheck;
  readonly passed: boolean;
};

const semanticCheckCases = [
  {
    name: 'detects for loops when range is used',
    code: 'for i in range(3):\n    print(i)',
    check: { type: 'has_for_loop' },
    passed: true,
  },
  {
    name: 'rejects for loop checks when only prose contains for',
    code: 'print("for i in range(3):")\n# for i in range(3):',
    check: { type: 'has_for_loop' },
    passed: false,
  },
  {
    name: 'detects while loops',
    code: 'count = 0\nwhile count < 3:\n    count = count + 1',
    check: { type: 'has_while_loop' },
    passed: true,
  },
  {
    name: 'rejects while loop checks without a while statement',
    code: 'count = 3\nprint(count)',
    check: { type: 'has_while_loop' },
    passed: false,
  },
  {
    name: 'detects targeted function definitions',
    code: 'def draw_square(size):\n    print(size)',
    check: { type: 'has_function_def', target: 'draw_square' },
    passed: true,
  },
  {
    name: 'rejects targeted function definitions with the wrong name',
    code: 'def draw_circle(size):\n    print(size)',
    check: { type: 'has_function_def', target: 'draw_square' },
    passed: false,
  },
  {
    name: 'detects if statements',
    code: 'score = 8\nif score >= 6:\n    print("pass")',
    check: { type: 'has_if_statement' },
    passed: true,
  },
  {
    name: 'rejects if statement checks without an if statement',
    code: 'score = 8\nprint(score >= 6)',
    check: { type: 'has_if_statement' },
    passed: false,
  },
  {
    name: 'detects targeted variables',
    code: 'score = 8\nprint(score)',
    check: { type: 'uses_variable', target: 'score' },
    passed: true,
  },
  {
    name: 'rejects variables that only appear in comments',
    code: '# score = 8\npoints = 8\nprint(points)',
    check: { type: 'uses_variable', target: 'score' },
    passed: false,
  },
  {
    name: 'detects targeted function calls',
    code: 'def draw_square(size):\n    print(size)\n\ndraw_square(80)',
    check: { type: 'has_function_call', target: 'draw_square' },
    passed: true,
  },
  {
    name: 'does not count a definition as a function call',
    code: 'def draw_square(size):\n    print(size)',
    check: { type: 'has_function_call', target: 'draw_square' },
    passed: false,
  },
] satisfies readonly SemanticCheckCase[];

describe('runSemanticChecks', () => {
  it.each(semanticCheckCases)('$name', ({ code, check, passed }) => {
    const tree = parsePython(code);
    const [result] = runSemanticChecks(tree, [check]);

    expect(result?.passed).toBe(passed);
  });

  it('uses Skulpt parse when window.Sk.parse is available', () => {
    const originalSk: unknown = window.Sk;
    const parsedTree = { kind: 'mock-python-tree' } as const;
    window.Sk = {
      parse: () => parsedTree,
    };

    try {
      const tree = parsePython('print("hello")');

      expect(tree.parser).toBe('skulpt');
      expect(tree.ast).toBe(parsedTree);
      expect(runSemanticChecks(tree, [{ type: 'has_function_call', target: 'print' }])).toEqual([
        { check: { type: 'has_function_call', target: 'print' }, passed: true },
      ]);
    } finally {
      window.Sk = originalSk;
    }
  });
});
