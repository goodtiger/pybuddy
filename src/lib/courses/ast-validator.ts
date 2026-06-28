import type { SemanticCheck } from '@/types/lesson';

type FeatureSummary = {
  readonly hasForLoop: boolean;
  readonly hasWhileLoop: boolean;
  readonly hasIfStatement: boolean;
  readonly functionDefs: ReadonlySet<string>;
  readonly functionCalls: ReadonlySet<string>;
  readonly identifiers: ReadonlySet<string>;
};

export type ParsedPythonTree = {
  readonly ast: unknown;
  readonly source: string;
  readonly summary: FeatureSummary;
  readonly parser: 'skulpt' | 'fallback';
  readonly parseError?: string;
};

export type SemanticCheckResult = {
  readonly check: SemanticCheck;
  readonly passed: boolean;
};

type SkulptParser = {
  readonly parse: (filename: string, code: string) => unknown;
};

const IDENTIFIER = '[A-Za-z_\\u0080-\\uFFFF][A-Za-z0-9_\\u0080-\\uFFFF]*';
const PYTHON_KEYWORDS = new Set([
  'and',
  'as',
  'assert',
  'break',
  'class',
  'continue',
  'def',
  'elif',
  'else',
  'except',
  'False',
  'finally',
  'for',
  'from',
  'global',
  'if',
  'import',
  'in',
  'is',
  'lambda',
  'None',
  'nonlocal',
  'not',
  'or',
  'pass',
  'raise',
  'return',
  'True',
  'try',
  'while',
  'with',
  'yield',
]);

function getSkulptParser(): SkulptParser | null {
  if (typeof window === 'undefined') return null;

  const candidate: unknown = window.Sk;
  if (typeof candidate !== 'object' || candidate === null || !('parse' in candidate)) return null;

  const parse: unknown = candidate.parse;
  if (typeof parse !== 'function') return null;

  return {
    parse: (filename, code) => parse.call(candidate, filename, code),
  };
}

function stripStringsAndComments(code: string): string {
  let output = '';
  let quote: 'single' | 'double' | null = null;
  let escaped = false;
  let inComment = false;

  for (const char of code) {
    if (inComment) {
      if (char === '\n') {
        output += '\n';
        inComment = false;
      } else {
        output += ' ';
      }
      continue;
    }

    if (quote) {
      if (char === '\n') {
        quote = null;
        output += '\n';
        escaped = false;
        continue;
      }

      if (escaped) {
        output += ' ';
        escaped = false;
        continue;
      }

      if (char === '\\') {
        output += ' ';
        escaped = true;
        continue;
      }

      if ((quote === 'single' && char === "'") || (quote === 'double' && char === '"')) {
        quote = null;
      }

      output += ' ';
      continue;
    }

    if (char === '#') {
      output += ' ';
      inComment = true;
      continue;
    }

    if (char === "'") {
      quote = 'single';
      output += ' ';
      continue;
    }

    if (char === '"') {
      quote = 'double';
      output += ' ';
      continue;
    }

    output += char;
  }

  return output;
}

function collectMatches(code: string, pattern: RegExp, groupIndex: number): Set<string> {
  const matches = new Set<string>();
  let match = pattern.exec(code);

  while (match) {
    const value = match[groupIndex];
    if (value && !PYTHON_KEYWORDS.has(value)) {
      matches.add(value);
    }
    match = pattern.exec(code);
  }

  return matches;
}

function summarizeSource(code: string): FeatureSummary {
  const safeCode = stripStringsAndComments(code);
  const identifierPattern = new RegExp(`\\b${IDENTIFIER}\\b`, 'g');
  const functionDefPattern = new RegExp(`^\\s*def\\s+(${IDENTIFIER})\\s*\\(`, 'gm');
  const functionCallPattern = new RegExp(`(?:^|[^.\\w\\u0080-\\uFFFF])(${IDENTIFIER})\\s*\\(|\\.(${IDENTIFIER})\\s*\\(`, 'g');
  const functionCalls = new Set<string>();

  for (const line of safeCode.split('\n')) {
    if (/^\s*def\s+/.test(line)) continue;

    let match = functionCallPattern.exec(line);

    while (match) {
      const value = match[1] ?? match[2];
      if (value && !PYTHON_KEYWORDS.has(value)) {
        functionCalls.add(value);
      }
      match = functionCallPattern.exec(line);
    }

    functionCallPattern.lastIndex = 0;
  }

  return {
    hasForLoop: /^\s*for\s+.+\s+in\s+.+:\s*$/m.test(safeCode),
    hasWhileLoop: /^\s*while\s+.+:\s*$/m.test(safeCode),
    hasIfStatement: /^\s*if\s+.+:\s*$/m.test(safeCode),
    functionDefs: collectMatches(safeCode, functionDefPattern, 1),
    functionCalls,
    identifiers: collectMatches(safeCode, identifierPattern, 0),
  };
}

function parseWithSkulpt(code: string): { readonly ast: unknown; readonly parseError?: string } {
  const parser = getSkulptParser();
  if (!parser) return { ast: null };

  try {
    return { ast: parser.parse('<stdin>', code) };
  } catch (error) {
    return {
      ast: null,
      parseError: error instanceof Error ? error.message : String(error),
    };
  }
}

export function parsePython(code: string): ParsedPythonTree {
  const parsed = parseWithSkulpt(code);

  return {
    ast: parsed.ast,
    source: code,
    summary: summarizeSource(code),
    parser: parsed.ast === null ? 'fallback' : 'skulpt',
    parseError: parsed.parseError,
  };
}

function checkPassed(summary: FeatureSummary, check: SemanticCheck): boolean {
  switch (check.type) {
    case 'has_for_loop':
      return summary.hasForLoop;
    case 'has_while_loop':
      return summary.hasWhileLoop;
    case 'has_function_def':
      return check.target ? summary.functionDefs.has(check.target) : summary.functionDefs.size > 0;
    case 'has_if_statement':
      return summary.hasIfStatement;
    case 'uses_variable':
      return check.target ? summary.identifiers.has(check.target) : summary.identifiers.size > 0;
    case 'has_function_call':
      return check.target ? summary.functionCalls.has(check.target) : summary.functionCalls.size > 0;
    default: {
      const exhaustive: never = check.type;
      return exhaustive;
    }
  }
}

export function runSemanticChecks(
  tree: ParsedPythonTree,
  checks: readonly SemanticCheck[]
): SemanticCheckResult[] {
  return checks.map((check) => ({
    check,
    passed: checkPassed(tree.summary, check),
  }));
}
