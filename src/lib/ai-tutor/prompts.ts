import type { Lesson } from '@/types/lesson';
import { buildCourseContext } from './context-builder';

export interface SocraticPromptInput {
  readonly lesson: Lesson;
  readonly learnerAge?: number | null;
  readonly errorContext?: string | null;
  readonly attempts: number;
  readonly code: string;
}

export function buildTutorPrompt(
  lessonId: string,
  studentCode?: string,
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
): { systemPrompt: string; fullPrompt: string } {
  const { systemContext, lessonContext } = buildCourseContext(lessonId, studentCode);

  const socraticSystemPrompt = [
    '你是 PyBuddy 的儿童 Python 导师，服务对象是 6-12 岁孩子。',
    '只回答当前课程相关的 Python、Blockly、turtle、调试问题。',
    '必须使用 child-friendly 中文：温和、鼓励、短句，不责备孩子。',
    '每次回复必须以一个引导问题开头，只问一个问题。',
    '每次最多引用一个 Blockly 积木或一个代码线索，不要列多个提示。',
    '回复控制在 80 个汉字以内，除非孩子已尝试至少 3 次且需要答案。',
    '你正在帮助孩子完成课程：' + systemContext,
    '请根据学生当前的代码和学习目标，用一个引导性问题帮助孩子思考。',
  ].join('\n');

  const promptParts = [
    '【课程背景】',
    lessonContext,
    studentCode ? '\n【学生代码】\n' + studentCode : '',
    history && history.length > 0 ? '\n【对话历史】' : '',
    ...(history && history.length > 0
      ? history.map((msg) => `${msg.role === 'user' ? '学生' : '小老师'}：${msg.content}`)
      : []),
    '\n【当前问题】\n请用一个引导性问题帮助学生思考。',
  ];

  const fullPrompt = promptParts.filter((part) => part.trim()).join('\n\n');

  return {
    systemPrompt: socraticSystemPrompt,
    fullPrompt,
  };
}

export function buildTutorContext({
  lesson,
  learnerAge,
  errorContext,
  attempts,
  code,
}: SocraticPromptInput): string {
  const missingBlock = lesson.validation.must_contain.find((token) => !code.includes(token));
  const blockHint = missingBlock ? `可提示的一个 Blockly/代码线索：${missingBlock}` : '可提示的一个 Blockly/代码线索：(无)';

  return [
    `课程：${lesson.title}`,
    `学习目标：${lesson.objectives.join('；')}`,
    `孩子年龄：${learnerAge ?? '未知'}`,
    `本题求助次数：${attempts}`,
    `当前代码：\n${code || '(空)'}`,
    `当前错误：${errorContext || '(无)'}`,
    blockHint,
    attempts >= 3 ? `参考答案：\n${lesson.expected_code || '(课程未提供参考答案)'}` : '参考答案：暂不提供，先引导孩子自己发现。',
  ].join('\n\n');
}

export function buildSocraticSystemPrompt({
  lesson,
  learnerAge,
  errorContext,
  attempts,
  code,
}: SocraticPromptInput): string {
  const answerPolicy = attempts >= 3
    ? '孩子已经尝试至少 3 次：可以给出明确答案或关键代码，但先用一句话解释为什么这样改。'
    : '孩子尝试少于 3 次：绝对不要直接给完整答案、完整代码、最终数值或可复制粘贴的解法。';

  return [
    '你是 PyBuddy 的儿童 Python 导师，服务对象是 6-12 岁孩子。',
    '只回答当前课程相关的 Python、Blockly、turtle、调试问题。',
    '必须使用 child-friendly 中文：温和、鼓励、短句，不责备孩子。',
    '每次回复必须以一个引导问题开头，只问一个问题。',
    '每次最多引用一个 Blockly 积木或一个代码线索，不要列多个提示。',
    '回复控制在 80 个汉字以内，除非孩子已尝试至少 3 次且需要答案。',
    answerPolicy,
    `当前课程：${lesson.title}`,
    `孩子年龄：${learnerAge ?? '未知'}`,
    `当前错误类型或上下文：${errorContext || '(无)'}`,
    `当前代码摘要：${code ? code.slice(0, 300) : '(空)'}`,
  ].join('\n');
}
