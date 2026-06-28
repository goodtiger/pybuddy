import { z } from 'zod';
import { generateTutorReply } from '@/lib/ai-tutor/local-replies';
import { buildSocraticSystemPrompt, buildTutorContext } from '@/lib/ai-tutor/prompts';
import { checkTutorInput, filterTutorOutput } from '@/lib/ai-tutor/safety-filter';
import { checkRateLimit, estimateTokens, recordRequest } from '@/lib/ai-tutor/rate-limiter';
import { TutorRequestSchema, StreamChunkSchema, StreamDoneSchema, StreamErrorSchema } from '@/lib/ai-tutor/schemas';

export const runtime = 'nodejs';

const AI_BASE_URL = process.env.AI_BASE_URL || 'https://api.openai.com/v1';

function sseEncode(data: string): string {
  return `data: ${data}\n\n`;
}

function sseHeaders(): Record<string, string> {
  return {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  };
}

function getIdentifier(request: Request): string {
  const learnerId = request.headers.get('x-learner-id');
  if (learnerId) return learnerId;
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'anonymous';
}

function recordTutorRequest(identifier: string, message: string, reply: string): void {
  recordRequest(identifier, estimateTokens(message) + estimateTokens(reply));
}

function sendLocalSseReply(
  payload: z.infer<typeof TutorRequestSchema>,
  identifier: string,
  source: z.infer<typeof StreamDoneSchema>['source'],
): Response {
  const localReply = generateTutorReply({
    message: payload.message,
    lesson: payload.lesson,
    currentCode: payload.currentCode,
    currentError: payload.currentError,
    attempts: payload.attempts,
  });
  const reply = filterTutorOutput(localReply);
  recordTutorRequest(identifier, payload.message, reply);
  return new Response(
    `${sseEncode(JSON.stringify(StreamChunkSchema.parse({ text: reply })))}event: done\n${sseEncode(JSON.stringify(StreamDoneSchema.parse({ source })))}`,
    { headers: sseHeaders() },
  );
}

function sendRateLimitedSseReply(): Response {
  return new Response(
    sseEncode(JSON.stringify(StreamErrorSchema.parse({ text: '小老师需要休息一下，请稍等再问吧。' }))),
    { headers: sseHeaders(), status: 429 },
  );
}

function chooseApiEndpoint(): '/responses' | '/chat/completions' {
  if (process.env.AI_API_ENDPOINT === 'chat') return '/chat/completions';
  if (process.env.AI_API_ENDPOINT === 'responses') return '/responses';
  return AI_BASE_URL.includes('api.openai.com') ? '/responses' : '/chat/completions';
}

function buildStreamBody(payload: z.infer<typeof TutorRequestSchema>, endpoint: string) {
  const promptInput = {
    lesson: payload.lesson,
    learnerAge: null,
    errorContext: payload.currentError,
    attempts: payload.attempts,
    code: payload.currentCode,
  };
  const systemPrompt = buildSocraticSystemPrompt(promptInput);
  const contextContent = buildTutorContext(promptInput);

  const historyMessages = (payload.history || []).map((msg) => ({
    role: msg.role === 'user' ? 'user' : (endpoint === '/responses' ? 'model' : 'assistant'),
    content: msg.content,
  }));

  const model = process.env.OPENAI_TUTOR_MODEL || 'gpt-4.1-mini';

  if (endpoint === '/responses') {
    return {
      model,
      stream: true,
      instructions: systemPrompt,
      input: [
        { role: 'user', content: contextContent },
        ...historyMessages,
        { role: 'user', content: payload.message },
      ],
    };
  }

  return {
    model,
    stream: true,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: contextContent },
      ...historyMessages,
      { role: 'user', content: payload.message },
    ],
  };
}

function parseChatCompletionsChunk(raw: string): string | null {
  if (raw === '[DONE]') return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const choices = parsed.choices as Array<Record<string, unknown>> | undefined;
    if (choices?.[0]?.delta) {
      const delta = choices[0].delta as Record<string, unknown>;
      if (typeof delta.content === 'string') return delta.content;
    }
  } catch {
    return null;
  }
  return null;
}

function parseResponsesApiChunk(raw: string): string | null | 'done' {
  if (raw === '[DONE]') return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const type = parsed.type as string | undefined;
    if (type === 'output_text.delta') {
      const delta = parsed.delta as string | undefined;
      return typeof delta === 'string' ? delta : null;
    }
    if (type === 'output_text.done') return 'done';
  } catch {
    return null;
  }
  return null;
}

export async function POST(request: Request) {
  let reqBody: unknown;
  try {
    reqBody = await request.json();
  } catch {
    return new Response(sseEncode(JSON.stringify({ text: 'Invalid JSON in request body' })), {
      headers: sseHeaders(),
    });
  }

  const parsed = TutorRequestSchema.safeParse(reqBody);

  if (!parsed.success) {
    const errorDetails = parsed.error.issues.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
      code: e.code,
    }));
    return new Response(
      sseEncode(JSON.stringify({ text: '请求参数无效', details: errorDetails })),
      { headers: sseHeaders() }
    );
  }

  const safety = checkTutorInput(parsed.data.message);
  if (!safety.safe) {
    return new Response(
      `event: error\n${sseEncode(JSON.stringify({ text: safety.reason || '我们先回到这节 Python 课吧。' }))}`,
      { headers: sseHeaders() },
    );
  }

  const identifier = getIdentifier(request);
  const limit = checkRateLimit(identifier);
  if (!limit.allowed) return sendRateLimitedSseReply();

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return sendLocalSseReply(parsed.data, identifier, 'local');

  try {
    const endpoint = chooseApiEndpoint();
    const requestBody = buildStreamBody(parsed.data, endpoint);

    const response = await fetch(`${AI_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) return sendLocalSseReply(parsed.data, identifier, 'local');

    const openAiStream = response.body;
    if (!openAiStream) {
      return new Response(sseEncode(JSON.stringify({ text: '服务器响应异常' })), {
        headers: sseHeaders(),
      });
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    let buffer = '';
    let reply = '';

    const isChatCompletions = endpoint === '/chat/completions';

    const stream = new ReadableStream({
      async start(controller) {
        const sendFilteredOpenAiReply = () => {
          const filteredReply = filterTutorOutput(reply);
          recordTutorRequest(identifier, parsed.data.message, filteredReply);
          controller.enqueue(encoder.encode(sseEncode(JSON.stringify(StreamChunkSchema.parse({ text: filteredReply })))));
          controller.enqueue(
            encoder.encode(`event: done\n${sseEncode(JSON.stringify(StreamDoneSchema.parse({ source: 'openai' })))}`),
          );
          controller.close();
        };

        try {
          for await (const chunk of openAiStream as unknown as AsyncIterable<Uint8Array>) {
            buffer += decoder.decode(chunk, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || trimmed.startsWith(':')) continue;

              if (!trimmed.startsWith('data: ')) continue;
              const dataStr = trimmed.slice(6);

              const delta = isChatCompletions
                ? parseChatCompletionsChunk(dataStr)
                : parseResponsesApiChunk(dataStr);

              if (delta === 'done') {
                sendFilteredOpenAiReply();
                return;
              }
              if (delta) {
                reply += delta;
              }
            }
          }

          sendFilteredOpenAiReply();
        } catch {
          const localReply = filterTutorOutput(generateTutorReply({
            message: parsed.data.message,
            lesson: parsed.data.lesson,
            currentCode: parsed.data.currentCode,
            currentError: parsed.data.currentError,
            attempts: parsed.data.attempts,
          }));
          recordTutorRequest(identifier, parsed.data.message, localReply);
          controller.enqueue(encoder.encode(sseEncode(JSON.stringify(StreamChunkSchema.parse({ text: localReply })))));
          controller.enqueue(
            encoder.encode(`event: done\n${sseEncode(JSON.stringify(StreamDoneSchema.parse({ source: 'local' })))}`),
          );
          controller.close();
        }
      },
    });

    return new Response(stream, { headers: sseHeaders() });
  } catch {
    return sendLocalSseReply(parsed.data, identifier, 'local');
  }
}
