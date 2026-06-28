import { z } from 'zod';

/**
 * TutorRequestSchema - Validates AI tutor API request payloads
 * Matches the structure sent from the frontend (src/lib/ai-tutor/client.ts)
 */
export const TutorRequestSchema = z.object({
  message: z.string().min(1, 'Message is required').max(240, 'Message must be 240 characters or less'),
  lessonId: z.string().min(1, 'Lesson ID is required').optional(),
  lesson: z.object({
    id: z.string().min(1, 'Lesson ID is required'),
    level: z.number().int().positive('Level must be a positive number'),
    number: z.number().int().positive('Lesson number must be a positive number'),
    title: z.string().min(1, 'Lesson title is required'),
    phase: z.enum(['block', 'hybrid', 'hint', 'code'], {
      error: 'Phase is required',
    }),
    objectives: z.array(z.string().min(1, 'Each objective must be a non-empty string')).min(1, 'At least one objective is required'),
    story: z.string().min(1, 'Story is required'),
    story_illustration: z.string().optional(),
    blocks: z.object({
      available: z.array(z.string().min(1, 'Each available block must be a non-empty string')).min(1, 'At least one available block is required'),
      locked: z.array(z.string().min(1, 'Each locked block must be a non-empty string')).optional(),
    }).strict(),
    expected_code: z.string().min(1, 'Expected code is required'),
    visual: z.object({
      type: z.enum(['text_output', 'turtle_canvas', 'animation', 'game'], {
        error: 'Visual type is required',
      }),
      expected_result: z.string().min(1, 'Expected result is required'),
      config: z.record(z.string(), z.unknown()).optional(),
    }).strict(),
    hints: z.array(z.string().min(1, 'Each hint must be a non-empty string')).min(1, 'At least one hint is required'),
    validation: z.object({
      must_contain: z.array(z.string()).min(1, 'At least one must_contain constraint is required'),
      must_not_contain: z.array(z.string()).optional(),
      run_test: z.boolean(),
      visual_check: z.string().optional(),
      turtle_actions: z.object({
        imported: z.boolean().optional(),
        created: z.boolean().optional(),
        min_movement: z.number().int().nonnegative().optional(),
        min_turns: z.number().int().nonnegative().optional(),
        min_circles: z.number().int().nonnegative().optional(),
        min_colors: z.number().int().nonnegative().optional(),
        min_pen_changes: z.number().int().nonnegative().optional(),
        min_repeats: z.number().int().nonnegative().optional(),
      }).optional(),
      output_contains: z.array(z.string()).optional(),
      semantic_checks: z.array(
        z.object({
          type: z.enum(['has_for_loop', 'has_while_loop', 'has_function_def', 'has_if_statement', 'uses_variable', 'has_function_call'], {
            error: 'Semantic check type is required',
          }),
          target: z.string().optional(),
        }).strict()
      ).optional(),
    }).strict(),
    debug_mode: z.object({
      has_bug: z.boolean(),
      bug_description: z.string().optional(),
      hint: z.string().optional(),
    }).optional(),
  }).strict(),
  currentCode: z.string().max(4000, 'Code must be 4000 characters or less'),
  currentError: z.string().nullable().optional(),
  attempts: z.number().int().min(1, 'Attempts must be at least 1').max(20, 'Attempts must be 20 or less').default(1),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant'], {
          error: 'Role must be either "user" or "assistant"',
        }),
        content: z.string().min(1, 'Content must be a non-empty string').max(500, 'Content must be 500 characters or less'),
      }).strict()
    )
    .max(10, 'History must contain 10 messages or less')
    .optional(),
}).strict();

/**
 * TutorResponseSchema - Validates AI tutor API response payloads
 */
export const TutorResponseSchema = z.object({
  reply: z.string().min(1, 'Reply is required'),
  source: z.enum(['openai', 'local', 'safety', 'rate-limited'], {
    error: 'Source is required',
  }),
}).strict();

/**
 * StreamChunkSchema - Validates streaming response chunks
 */
export const StreamChunkSchema = z.object({
  text: z.string().min(1, 'Text content is required'),
}).strict();

/**
 * StreamDoneSchema - Validates streaming done event
 */
export const StreamDoneSchema = z.object({
  source: z.enum(['openai', 'local', 'safety'], {
    error: 'Source is required',
  }),
}).strict();

/**
 * StreamErrorSchema - Validates streaming error event
 */
export const StreamErrorSchema = z.object({
  text: z.string().min(1, 'Error message is required'),
}).strict();

// Export types
export type TutorRequest = z.infer<typeof TutorRequestSchema>;
export type TutorResponse = z.infer<typeof TutorResponseSchema>;
export type StreamChunk = z.infer<typeof StreamChunkSchema>;
export type StreamDone = z.infer<typeof StreamDoneSchema>;
export type StreamError = z.infer<typeof StreamErrorSchema>;
