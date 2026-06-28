import { describe, expect, it } from 'vitest';
import {
  StreamChunkSchema,
  StreamDoneSchema,
  StreamErrorSchema,
  TutorRequestSchema,
  TutorResponseSchema,
} from './schemas';
import type { Lesson } from '@/types/lesson';

/**
 * Build a valid Lesson object that satisfies the strict TutorRequestSchema.
 * Mirrors src/lib/courses/skill-analyzer.test.ts so tests stay independent
 * of course JSON files on disk.
 */
function makeLesson(overrides: Partial<Lesson> = {}): Lesson {
  return {
    id: overrides.id ?? 'lesson_test',
    level: overrides.level ?? 1,
    number: overrides.number ?? 1,
    title: overrides.title ?? '和小海龟打招呼',
    phase: overrides.phase ?? 'block',
    objectives: overrides.objectives ?? ['使用 print 输出一句话'],
    story: overrides.story ?? '帮小海龟说你好。',
    blocks: overrides.blocks ?? { available: ['text_print', 'text'] },
    expected_code: overrides.expected_code ?? 'print("你好")',
    visual: overrides.visual ?? { type: 'text_output', expected_result: '你好' },
    hints: overrides.hints ?? ['先找到打印积木。'],
    validation: overrides.validation ?? {
      must_contain: ['print'],
      run_test: true,
      output_contains: ['你好'],
    },
  };
}

function makeRequest(overrides: Record<string, unknown> = {}) {
  return {
    message: '小老师，这段代码怎么改？',
    lesson: makeLesson(),
    currentCode: 'print("你好")',
    ...overrides,
  };
}

describe('TutorRequestSchema', () => {
  describe('valid payloads', () => {
    it('accepts a minimal valid request', () => {
      const result = TutorRequestSchema.safeParse(makeRequest());
      expect(result.success).toBe(true);
    });

    it('accepts a request with optional lessonId', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ lessonId: 'lesson_001' }),
      );
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.lessonId).toBe('lesson_001');
      }
    });

    it('accepts a request with optional currentError', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ currentError: 'NameError: name foo is not defined' }),
      );
      expect(result.success).toBe(true);
    });

    it('accepts currentError set to null', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ currentError: null }),
      );
      expect(result.success).toBe(true);
    });

    it('accepts a request with valid history', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          history: [
            { role: 'user', content: '第一轮提问' },
            { role: 'assistant', content: '第一轮回复' },
            { role: 'user', content: '第二轮提问' },
          ],
        }),
      );
      expect(result.success).toBe(true);
    });

    it('applies the default value of 1 for attempts', () => {
      const result = TutorRequestSchema.safeParse(makeRequest());
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.attempts).toBe(1);
      }
    });

    it('accepts an empty currentCode string', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ currentCode: '' }),
      );
      expect(result.success).toBe(true);
    });
  });

  describe('message validation', () => {
    it('rejects missing message with a type error', () => {
      const payload = makeRequest();
      // @ts-expect-error - intentionally omitting required field
      delete payload.message;
      const result = TutorRequestSchema.safeParse(payload);
      expect(result.success).toBe(false);
      if (!result.success) {
        const issue = result.error.issues.find((i) => i.path[0] === 'message');
        expect(issue).toBeDefined();
        expect(issue?.code).toBe('invalid_type');
      }
    });

    it('rejects an empty message string', () => {
      const result = TutorRequestSchema.safeParse(makeRequest({ message: '' }));
      expect(result.success).toBe(false);
      if (!result.success) {
        const issue = result.error.issues.find((i) => i.path[0] === 'message');
        expect(issue?.message).toBe('Message is required');
      }
    });

    it('rejects a message longer than 240 characters', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ message: 'a'.repeat(241) }),
      );
      expect(result.success).toBe(false);
      if (!result.success) {
        const issue = result.error.issues.find((i) => i.path[0] === 'message');
        expect(issue).toBeDefined();
      }
    });

    it('accepts a message exactly 240 characters long', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ message: 'a'.repeat(240) }),
      );
      expect(result.success).toBe(true);
    });

    it('rejects a non-string message', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ message: 12345 }),
      );
      expect(result.success).toBe(false);
    });
  });

  describe('attempts validation', () => {
    it('rejects attempts less than 1', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ attempts: 0 }),
      );
      expect(result.success).toBe(false);
      if (!result.success) {
        const issue = result.error.issues.find((i) => i.path[0] === 'attempts');
        expect(issue).toBeDefined();
      }
    });

    it('rejects attempts greater than 20', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ attempts: 21 }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects non-integer attempts', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ attempts: 1.5 }),
      );
      expect(result.success).toBe(false);
    });

    it('accepts attempts at the boundary values', () => {
      expect(
        TutorRequestSchema.safeParse(makeRequest({ attempts: 1 })).success,
      ).toBe(true);
      expect(
        TutorRequestSchema.safeParse(makeRequest({ attempts: 20 })).success,
      ).toBe(true);
    });
  });

  describe('currentCode validation', () => {
    it('rejects currentCode longer than 4000 characters', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ currentCode: 'x'.repeat(4001) }),
      );
      expect(result.success).toBe(false);
    });

    it('accepts currentCode exactly 4000 characters', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ currentCode: 'x'.repeat(4000) }),
      );
      expect(result.success).toBe(true);
    });

    it('rejects non-string currentCode', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ currentCode: 123 }),
      );
      expect(result.success).toBe(false);
    });
  });

  describe('lesson validation', () => {
    it('rejects missing lesson object', () => {
      const payload = makeRequest();
      // @ts-expect-error - intentionally omitting required field
      delete payload.lesson;
      const result = TutorRequestSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects lesson with empty title', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ lesson: makeLesson({ title: '' }) }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects lesson with invalid phase', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          lesson: makeLesson({ phase: 'invalid' as unknown as 'block' }),
        }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects lesson with empty objectives array', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ lesson: makeLesson({ objectives: [] }) }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects lesson with empty available blocks', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ lesson: makeLesson({ blocks: { available: [] } }) }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects lesson with invalid visual type', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          lesson: makeLesson({
            visual: { type: 'unknown' as 'text_output', expected_result: 'x' },
          }),
        }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects lesson with empty validation.must_contain', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          lesson: makeLesson({
            validation: { must_contain: [], run_test: true },
          }),
        }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects lesson with non-boolean validation.run_test', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          lesson: makeLesson({
            validation: { must_contain: ['print'], run_test: 'yes' as unknown as boolean },
          }),
        }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects lesson with non-positive level', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ lesson: makeLesson({ level: 0 }) }),
      );
      expect(result.success).toBe(false);
    });
  });

  describe('history validation', () => {
    it('rejects history with invalid role', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          history: [{ role: 'system' as 'user', content: 'hi' }],
        }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects history item with empty content', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          history: [{ role: 'user', content: '' }],
        }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects history item with content longer than 500 chars', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          history: [{ role: 'user', content: 'x'.repeat(501) }],
        }),
      );
      expect(result.success).toBe(false);
    });

    it('rejects history array longer than 10 items', () => {
      const history = Array.from({ length: 11 }, () => ({
        role: 'user' as const,
        content: 'hi',
      }));
      const result = TutorRequestSchema.safeParse(makeRequest({ history }));
      expect(result.success).toBe(false);
    });

    it('accepts history with exactly 10 items', () => {
      const history = Array.from({ length: 10 }, () => ({
        role: 'user' as const,
        content: 'hi',
      }));
      const result = TutorRequestSchema.safeParse(makeRequest({ history }));
      expect(result.success).toBe(true);
    });

    it('rejects history item with extra fields (strict)', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({
          history: [{ role: 'user', content: 'hi', timestamp: 12345 }],
        }),
      );
      expect(result.success).toBe(false);
    });
  });

  describe('strict mode (rejects extra top-level fields)', () => {
    it('rejects requests with unknown top-level keys', () => {
      const result = TutorRequestSchema.safeParse(
        makeRequest({ unknownField: 'value' }),
      );
      expect(result.success).toBe(false);
      if (!result.success) {
        const issue = result.error.issues.find(
          (i) => i.message.toLowerCase().includes('unrecognized'),
        );
        expect(issue).toBeDefined();
      }
    });

    it('accepts requests without optional fields', () => {
      // currentError, history, lessonId are all optional
      const minimal = {
        message: 'help',
        lesson: makeLesson(),
        currentCode: '',
      };
      const result = TutorRequestSchema.safeParse(minimal);
      expect(result.success).toBe(true);
    });
  });
});

describe('TutorResponseSchema', () => {
  it('accepts a valid response with reply and source', () => {
    const result = TutorResponseSchema.safeParse({
      reply: '试试看 print 这个积木～',
      source: 'openai',
    });
    expect(result.success).toBe(true);
  });

  it.each(['openai', 'local', 'safety', 'rate-limited'] as const)(
    'accepts source = %s',
    (source) => {
      const result = TutorResponseSchema.safeParse({ reply: 'hi', source });
      expect(result.success).toBe(true);
    },
  );

  it('rejects an unknown source value', () => {
    const result = TutorResponseSchema.safeParse({
      reply: 'hi',
      source: 'unknown',
    });
    expect(result.success).toBe(false);
  });

  it('rejects missing reply', () => {
    const result = TutorResponseSchema.safeParse({ source: 'local' });
    expect(result.success).toBe(false);
  });

  it('rejects an empty reply string', () => {
    const result = TutorResponseSchema.safeParse({
      reply: '',
      source: 'local',
    });
    expect(result.success).toBe(false);
  });

  it('rejects extra top-level fields (strict)', () => {
    const result = TutorResponseSchema.safeParse({
      reply: 'hi',
      source: 'local',
      extra: 'nope',
    });
    expect(result.success).toBe(false);
  });
});

describe('StreamChunkSchema', () => {
  it('accepts a valid streaming chunk', () => {
    const result = StreamChunkSchema.safeParse({ text: '一段回复内容' });
    expect(result.success).toBe(true);
  });

  it('rejects missing text', () => {
    const result = StreamChunkSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('rejects an empty text string', () => {
    const result = StreamChunkSchema.safeParse({ text: '' });
    expect(result.success).toBe(false);
  });

  it('rejects extra fields (strict)', () => {
    const result = StreamChunkSchema.safeParse({
      text: 'hi',
      content: 'should not be here',
    });
    expect(result.success).toBe(false);
  });
});

describe('StreamDoneSchema', () => {
  it.each(['openai', 'local', 'safety'] as const)(
    'accepts source = %s',
    (source) => {
      const result = StreamDoneSchema.safeParse({ source });
      expect(result.success).toBe(true);
    },
  );

  it('rejects an invalid source', () => {
    const result = StreamDoneSchema.safeParse({ source: 'whatever' });
    expect(result.success).toBe(false);
  });

  it('rejects missing source', () => {
    const result = StreamDoneSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('rejects extra fields (strict)', () => {
    const result = StreamDoneSchema.safeParse({
      source: 'openai',
      extra: true,
    });
    expect(result.success).toBe(false);
  });
});

describe('StreamErrorSchema', () => {
  it('accepts a valid error chunk', () => {
    const result = StreamErrorSchema.safeParse({ text: '出错了，请稍后再试。' });
    expect(result.success).toBe(true);
  });

  it('rejects an empty error message', () => {
    const result = StreamErrorSchema.safeParse({ text: '' });
    expect(result.success).toBe(false);
  });

  it('rejects extra fields (strict)', () => {
    const result = StreamErrorSchema.safeParse({ text: 'oops', code: 500 });
    expect(result.success).toBe(false);
  });
});
