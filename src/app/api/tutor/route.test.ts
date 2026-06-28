import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Lesson } from '@/types/lesson';

const lesson: Lesson = {
  id: 'lesson_001',
  level: 1,
  number: 1,
  title: '和小海龟打招呼',
  phase: 'block',
  objectives: ['使用 print 输出一句话'],
  story: '帮小海龟说你好。',
  blocks: { available: ['text_print', 'text'] },
  expected_code: 'print("你好，小海龟！")',
  visual: { type: 'text_output', expected_result: '你好，小海龟！' },
  hints: ['先找到打印积木。'],
  validation: { must_contain: ['print'], run_test: true },
};

function makeRequest(path: string, learnerId: string, nonce = 0): Request {
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-learner-id': learnerId,
    },
    body: JSON.stringify({
      message: `print 这里怎么写？${learnerId}-${nonce}`,
      lesson,
      currentCode: '',
      attempts: 1,
    }),
  });
}

async function readSseText(response: Response): Promise<string> {
  return await response.text();
}

describe('tutor route safety', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('filters unsafe OpenAI replies before returning JSON', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    vi.stubEnv('AI_API_ENDPOINT', 'responses');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      output_text: '完整代码如下：\n```python\nprint("你好，小海龟！")\nprint("继续加油")\nprint("再试一次")\nprint("观察输出")\nprint("完成啦")\n```',
    }))));

    const { POST } = await import('./route');

    const response = await POST(makeRequest('/api/tutor', 'json-filter-student'));
    const payload = await response.json() as { reply: string; source: string };

    expect(response.status).toBe(200);
    expect(payload.source).toBe('openai');
    expect(payload.reply).toContain('不能直接把完整代码告诉你');
    expect(payload.reply).not.toContain('print("你好，小海龟！")');
  });

  it('rate limits local fallback JSON replies after repeated requests', async () => {
    const { POST } = await import('./route');
    const learnerId = 'json-local-limit-student';

    await POST(makeRequest('/api/tutor', learnerId, 1));
    await POST(makeRequest('/api/tutor', learnerId, 2));
    await POST(makeRequest('/api/tutor', learnerId, 3));
    const response = await POST(makeRequest('/api/tutor', learnerId, 4));

    expect(response.status).toBe(429);
  });
});

describe('tutor stream route safety', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('filters unsafe OpenAI stream chunks before returning SSE', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'test-key');
    vi.stubEnv('AI_API_ENDPOINT', 'responses');
    vi.stubGlobal('fetch', vi.fn(async () => new Response(
      'data: {"type":"output_text.delta","delta":"完整代码如下：\\n```python\\nprint(\\"你好，小海龟！\\")\\nprint(\\"继续加油\\")\\nprint(\\"再试一次\\")\\nprint(\\"观察输出\\")\\nprint(\\"完成啦\\")\\n```"}\n\ndata: {"type":"output_text.done"}\n\n'
    )));

    const { POST } = await import('./stream/route');

    const response = await POST(makeRequest('/api/tutor/stream', 'stream-filter-student'));
    const body = await readSseText(response);

    expect(response.status).toBe(200);
    expect(body).toContain('不能直接把完整代码告诉你');
    expect(body).not.toContain('print');
  });

  it('rate limits local fallback stream replies after repeated requests', async () => {
    const { POST } = await import('./stream/route');
    const learnerId = 'stream-local-limit-student';

    await POST(makeRequest('/api/tutor/stream', learnerId, 1));
    await POST(makeRequest('/api/tutor/stream', learnerId, 2));
    await POST(makeRequest('/api/tutor/stream', learnerId, 3));
    const response = await POST(makeRequest('/api/tutor/stream', learnerId, 4));

    expect(response.status).toBe(429);
    expect(await readSseText(response)).toContain('小老师需要休息一下');
  });
});
