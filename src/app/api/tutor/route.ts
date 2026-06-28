import { NextResponse } from 'next/server';
import { z } from 'zod';
import { generateTutorReply } from '@/lib/ai-tutor/local-replies';
import { buildSocraticSystemPrompt, buildTutorContext, buildTutorPrompt } from '@/lib/ai-tutor/prompts';
import { checkTutorInput, filterTutorOutput } from '@/lib/ai-tutor/safety-filter';
import { checkRateLimit, estimateTokens, recordRequest } from '@/lib/ai-tutor/rate-limiter';
import { TutorRequestSchema, TutorResponseSchema } from '@/lib/ai-tutor/schemas';

export const runtime = 'nodejs';

const AI_BASE_URL =
  process.env.AI_BASE_URL || 'https://api.openai.com/v1';

function buildOpenaiRequestBody(
  model: string,
  systemPrompt: string,
  contextContent: string,
  historyMessages: Array<{ role: string; content: string }>,
  userMessage: string,
) {
  return {
    model,
    instructions: systemPrompt,
    input: [
      { role: 'user', content: contextContent },
      ...historyMessages,
      { role: 'user', content: userMessage },
    ],
  };
}

function buildChatCompletionsRequestBody(
  model: string,
  systemPrompt: string,
  contextContent: string,
  historyMessages: Array<{ role: string; content: string }>,
  userMessage: string,
) {
  return {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: contextContent },
      ...historyMessages.map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content,
      })),
      { role: 'user', content: userMessage },
    ],
  };
}

function extractResponseText(data: unknown): string | null {
  const record = data as Record<string, unknown>;
  if (
    data &&
    typeof data === 'object' &&
    'output_text' in data &&
    typeof data.output_text === 'string'
  ) {
    return data.output_text.trim();
  }

  if (
    'choices' in record &&
    Array.isArray(record.choices) &&
    record.choices.length > 0
  ) {
    const first = (record.choices[0] as Record<string, unknown>)
      ?.message as Record<string, unknown> | undefined;
    if (first?.content && typeof first.content === 'string') {
      return first.content.trim();
    }
  }

  return null;
}

function getIdentifier(request: Request): string {
  const learnerId = request.headers.get('x-learner-id');
  if (learnerId) return learnerId;
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return 'anonymous';
}

function localReply(payload: z.infer<typeof TutorRequestSchema>) {
  return generateTutorReply({
    message: payload.message,
    lesson: payload.lesson,
    currentCode: payload.currentCode,
    currentError: payload.currentError,
    attempts: payload.attempts,
  });
}

function recordTutorRequest(identifier: string, message: string, reply: string): void {
  recordRequest(identifier, estimateTokens(message) + estimateTokens(reply));
}

function localResponse(payload: z.infer<typeof TutorRequestSchema>, identifier: string) {
  const reply = filterTutorOutput(localReply(payload));
  recordTutorRequest(identifier, payload.message, reply);
  return NextResponse.json({ reply, source: 'local' });
}

export async function POST(request: Request) {
  let reqBody: unknown;
  try {
    reqBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON in request body' }, { status: 400 });
  }

  const parsed = TutorRequestSchema.safeParse(reqBody);

  if (!parsed.success) {
    const errorDetails = parsed.error.issues.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
      code: e.code,
    }));
    return NextResponse.json(
      { error: 'Invalid tutor request', details: errorDetails },
      { status: 400 }
    );
  }

  const safety = checkTutorInput(parsed.data.message);
  if (!safety.safe) {
    return NextResponse.json({
      reply: safety.reason || '我们先回到这节 Python 课吧。',
      source: 'safety',
    });
  }

  const identifier = getIdentifier(request);
  const limit = checkRateLimit(identifier);
  if (!limit.allowed) {
    return NextResponse.json(
      { reply: '小老师需要休息一下，请稍等再问吧。', source: 'rate-limited' },
      { status: 429 },
    );
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return localResponse(parsed.data, identifier);
  }

  try {
    const lessonId = parsed.data.lessonId || parsed.data.lesson.id;
    const { systemPrompt, fullPrompt } = buildTutorPrompt(
      lessonId,
      parsed.data.currentCode,
      parsed.data.history
    );

    const historyMessages = (parsed.data.history || []).map((msg) => ({
      role: msg.role === 'user' ? 'user' : 'model',
      content: msg.content,
    }));

    const isResponsesApi = process.env.AI_API_ENDPOINT === 'responses' ||
      (!process.env.AI_API_ENDPOINT && AI_BASE_URL.includes('api.openai.com'));

    const apiEndpoint = process.env.AI_API_ENDPOINT === 'chat' ? '/chat/completions' :
      isResponsesApi ? '/responses' : '/chat/completions';

    const requestBody = apiEndpoint === '/responses'
      ? buildOpenaiRequestBody(
          process.env.OPENAI_TUTOR_MODEL || 'gpt-4.1-mini',
          systemPrompt,
          fullPrompt,
          historyMessages,
          parsed.data.message,
        )
      : buildChatCompletionsRequestBody(
          process.env.OPENAI_TUTOR_MODEL || 'gpt-4.1-mini',
          systemPrompt,
          fullPrompt,
          historyMessages,
          parsed.data.message,
        );

    const response = await fetch(`${AI_BASE_URL}${apiEndpoint}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      return localResponse(parsed.data, identifier);
    }

    const data = await response.json();
    const rawReply = extractResponseText(data);
    const reply = rawReply ? filterTutorOutput(rawReply) : null;

    const responseValidation = TutorResponseSchema.safeParse({ reply, source: 'openai' });
    if (!responseValidation.success) {
      return localResponse(parsed.data, identifier);
    }

    const validatedReply = responseValidation.data.reply;
    recordTutorRequest(identifier, parsed.data.message, validatedReply);

    return NextResponse.json({
      reply: validatedReply,
      source: 'openai',
    });
  } catch {
    return localResponse(parsed.data, identifier);
  }
}
