import type { Lesson, SemanticCheck, SemanticCheckType } from '@/types/lesson';
import type { ParsedPythonTree } from './ast-validator';
import { parsePython } from './ast-validator';
import type { LessonValidationResult } from './lesson-validation';

/**
 * Hint level progression:
 * 1 = vague (gentle, kid-friendly nudge)
 * 2 = medium (names the missing concept)
 * 3 = specific (includes a tiny code example)
 */
export type HintLevel = 1 | 2 | 3;

export interface GeneratedHint {
  readonly hint: string;
  readonly hintLevel: HintLevel;
}

/**
 * Hint message templates per semantic check type and level.
 *
 * `{target}` is substituted with `check.target` when present so the hint
 * names the specific construct the student needs to use.
 */
const SEMANTIC_HINTS: Record<SemanticCheckType, Record<HintLevel, string>> = {
  has_for_loop: {
    1: 'Try using a `for` loop to repeat something multiple times.',
    2: 'A `for` loop repeats a block of code. You can pair it with `range(...)` for a known number of steps.',
    3: 'Try writing a `for` loop, for example: `for i in range(3):` followed by an indented line.',
  },
  has_while_loop: {
    1: 'A `while` loop might help you repeat until a condition changes.',
    2: '`while` keeps running as long as a condition stays true.',
    3: 'Try writing a `while` loop, for example: `while count < 3:` followed by an indented line.',
  },
  has_function_def: {
    1: 'Can you define your own function with `def`?',
    2: 'Use `def` to give a reusable block of code a name.',
    3: 'Try writing a function definition, for example: `def my_function():` followed by an indented line.',
  },
  has_if_statement: {
    1: 'What if you used `if` to make a decision?',
    2: '`if` runs a block only when a condition is true.',
    3: 'Try writing an `if` statement, for example: `if score > 6:` followed by an indented line.',
  },
  uses_variable: {
    1: 'You might need to save a value in a variable first.',
    2: 'Variables let you store a value with `=` and reuse it later.',
    3: 'Try defining a variable first, for example: `score = 8`, then use it on the next line.',
  },
  has_function_call: {
    1: 'Try calling a function like `print()` or `range()`.',
    2: 'A function call ends with parentheses `()` and may take inputs.',
    3: 'Try calling a function, for example: `print("hello")` or `range(5)`.',
  },
};

/**
 * Targeted variants of the level-2 and level-3 hints. These explicitly
 * mention the required name so the student knows what to type. Level 1 stays
 * general so the first reveal is still a friendly nudge.
 */
const TARGETED_SEMANTIC_HINTS: Record<SemanticCheckType, Partial<Record<HintLevel, string>>> = {
  has_for_loop: {},
  has_while_loop: {},
  has_function_def: {
    2: 'Use `def` to define a function named `{target}`.',
    3: 'Try: `def {target}():` followed by an indented line.',
  },
  has_if_statement: {},
  uses_variable: {
    2: 'Create a variable called `{target}` and reuse it later.',
    3: 'Try: `{target} = 8`, then use `{target}` in the next line.',
  },
  has_function_call: {
    2: 'Call the function `{target}` — it ends with parentheses `()`.',
    3: 'Try: `{target}("hello")` or `{target}(5)`.',
  },
};

const COMPLEX_TOKEN_PATTERNS = ['turtle.', 'import ', 'def ', 'for ', 'while ', 'if ', 'range('];

function clampLevel(value: number): HintLevel {
  if (value <= 1) return 1;
  if (value >= 3) return 3;
  return 2;
}

function hasMeaningfulTarget(check: SemanticCheck): boolean {
  return typeof check.target === 'string' && check.target.length > 0;
}

export function generateSemanticHint(
  check: SemanticCheck,
  requestedLevel: HintLevel = 1
): GeneratedHint {
  const targeted = hasMeaningfulTarget(check);
  // A targeted check (e.g. "use variable `score`") is more specific by
  // nature, so we always render at least the level-2 message.
  const hintLevel: HintLevel = targeted
    ? (Math.max(requestedLevel, 2) as HintLevel)
    : requestedLevel;

  if (targeted) {
    const targetedTemplate = TARGETED_SEMANTIC_HINTS[check.type][hintLevel];
    if (targetedTemplate) {
      return {
        hint: targetedTemplate.replaceAll('{target}', check.target ?? ''),
        hintLevel,
      };
    }
  }

  return {
    hint: SEMANTIC_HINTS[check.type][hintLevel],
    hintLevel,
  };
}

export function generateTokenHint(
  missingToken: string,
  requestedLevel: HintLevel = 1
): GeneratedHint {
  const isComplex = COMPLEX_TOKEN_PATTERNS.some((pattern) => missingToken.includes(pattern));
  // Complex constructs deserve the most specific message even on the first ask.
  const baseLevel: HintLevel = isComplex ? 3 : 2;
  const hintLevel: HintLevel = clampLevel(Math.max(requestedLevel, baseLevel));

  if (hintLevel === 1) {
    return {
      hint: 'You are missing an important piece. Re-read the task and try one more idea.',
      hintLevel,
    };
  }
  if (hintLevel === 2) {
    return {
      hint: `Try adding "${missingToken}" to your code to make the next step work.`,
      hintLevel,
    };
  }
  return {
    hint: `Add this exact piece to your code: "${missingToken}".`,
    hintLevel,
  };
}

export function generateBlockedTokenHint(blockedToken: string): GeneratedHint {
  return {
    hint: `"${blockedToken}" is not allowed in this lesson. Try a simpler approach instead.`,
    hintLevel: 2,
  };
}

/**
 * Progress the hint level. Capped at 3. Called each time the learner asks for
 * the next hint so messages become more specific over time.
 */
export function calculateHintLevel(
  currentHintLevel: HintLevel,
  _semanticFailures?: readonly SemanticCheck[],
  _missingTokens?: readonly string[]
): HintLevel {
  return clampLevel(currentHintLevel + 1);
}

/**
 * Re-analyze the student's code so the caller can branch on what they have
 * already written (loops, functions, etc.) when crafting follow-up hints.
 */
export function analyzeStudentCode(studentCode: string): ParsedPythonTree {
  return parsePython(studentCode);
}

export interface GenerateHintOptions {
  /**
   * Which level to render at. Defaults to 1 so the first ask shows the most
   * gentle, kid-friendly message. Pass the previously shown level plus one to
   * walk the student toward a more specific hint.
   */
  readonly requestedLevel?: HintLevel;
}

/**
 * Generate a single targeted hint for the student. Prefers semantic failures,
 * then missing tokens, then blocked tokens, then falls back to lesson-defined
 * hints. Returns null when there is nothing to hint about (validation passed).
 */
export function generateHint(
  _studentCode: string,
  lesson: Lesson,
  validationResult: LessonValidationResult,
  options: GenerateHintOptions = {}
): GeneratedHint | null {
  if (validationResult.passed) {
    return null;
  }

  const requestedLevel: HintLevel = clampLevel(options.requestedLevel ?? 1);

  if (validationResult.semanticFailures && validationResult.semanticFailures.length > 0) {
    return pickSemanticHint(validationResult.semanticFailures, requestedLevel);
  }

  if (validationResult.missingTokens.length > 0) {
    return generateTokenHint(validationResult.missingTokens[0], requestedLevel);
  }

  if (validationResult.blockedTokens.length > 0) {
    return generateBlockedTokenHint(validationResult.blockedTokens[0]);
  }

  if (lesson.hints && lesson.hints.length > 0) {
    return {
      hint: lesson.hints[Math.min(requestedLevel - 1, lesson.hints.length - 1)],
      hintLevel: requestedLevel,
    };
  }

  return null;
}

function pickSemanticHint(
  failures: readonly { readonly check: SemanticCheck }[],
  requestedLevel: HintLevel
): GeneratedHint {
  // Prefer a targeted failure (e.g. "call `draw_square`") so the hint can
  // reference the specific name the student needs.
  const targeted = failures.find((failure) => hasMeaningfulTarget(failure.check));
  const primary = targeted ?? failures[0];
  return generateSemanticHint(primary.check, requestedLevel);
}
