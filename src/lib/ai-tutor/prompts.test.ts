import { describe, expect, it } from 'vitest';
import { buildSocraticSystemPrompt, buildTutorContext } from '@/lib/ai-tutor/prompts';
import type { Lesson } from '@/types/lesson';

const lesson: Lesson = {
  id: 'lesson_test',
  level: 1,
  number: 1,
  title: '和小海龟打招呼',
  phase: 'block',
  objectives: ['使用 print 输出一句话', '认识字符串'],
  story: '帮小海龟说你好。',
  blocks: {
    available: ['text_print', 'text'],
  },
  expected_code: 'print("你好，小海龟！")',
  visual: {
    type: 'text_output',
    expected_result: '你好，小海龟！',
  },
  hints: ['先找到打印积木。'],
  validation: {
    must_contain: ['print', '你好'],
    run_test: true,
    output_contains: ['你好'],
  },
};

describe('buildSocraticSystemPrompt', () => {
  it('keeps a no-error first attempt Socratic', () => {
    const result = {
      system: buildSocraticSystemPrompt({
        lesson,
        learnerAge: 8,
        errorContext: null,
        attempts: 1,
        code: '',
      }),
      context: buildTutorContext({
        lesson,
        learnerAge: 8,
        errorContext: null,
        attempts: 1,
        code: '',
      }),
    };

    expect(result).toMatchInlineSnapshot(`
      {
        "context": "课程：和小海龟打招呼

      学习目标：使用 print 输出一句话；认识字符串

      孩子年龄：8

      本题求助次数：1

      当前代码：
      (空)

      当前错误：(无)

      可提示的一个 Blockly/代码线索：print

      参考答案：暂不提供，先引导孩子自己发现。",
        "system": "你是 PyBuddy 的儿童 Python 导师，服务对象是 6-12 岁孩子。
      只回答当前课程相关的 Python、Blockly、turtle、调试问题。
      必须使用 child-friendly 中文：温和、鼓励、短句，不责备孩子。
      每次回复必须以一个引导问题开头，只问一个问题。
      每次最多引用一个 Blockly 积木或一个代码线索，不要列多个提示。
      回复控制在 80 个汉字以内，除非孩子已尝试至少 3 次且需要答案。
      孩子尝试少于 3 次：绝对不要直接给完整答案、完整代码、最终数值或可复制粘贴的解法。
      当前课程：和小海龟打招呼
      孩子年龄：8
      当前错误类型或上下文：(无)
      当前代码摘要：(空)",
      }
    `);
  });

  it('keeps a NameError first attempt Socratic', () => {
    const result = {
      system: buildSocraticSystemPrompt({
        lesson,
        learnerAge: 7,
        errorContext: 'NameError: name pritn is not defined',
        attempts: 1,
        code: 'pritn("你好")',
      }),
      context: buildTutorContext({
        lesson,
        learnerAge: 7,
        errorContext: 'NameError: name pritn is not defined',
        attempts: 1,
        code: 'pritn("你好")',
      }),
    };

    expect(result).toMatchInlineSnapshot(`
      {
        "context": "课程：和小海龟打招呼

      学习目标：使用 print 输出一句话；认识字符串

      孩子年龄：7

      本题求助次数：1

      当前代码：
      pritn("你好")

      当前错误：NameError: name pritn is not defined

      可提示的一个 Blockly/代码线索：print

      参考答案：暂不提供，先引导孩子自己发现。",
        "system": "你是 PyBuddy 的儿童 Python 导师，服务对象是 6-12 岁孩子。
      只回答当前课程相关的 Python、Blockly、turtle、调试问题。
      必须使用 child-friendly 中文：温和、鼓励、短句，不责备孩子。
      每次回复必须以一个引导问题开头，只问一个问题。
      每次最多引用一个 Blockly 积木或一个代码线索，不要列多个提示。
      回复控制在 80 个汉字以内，除非孩子已尝试至少 3 次且需要答案。
      孩子尝试少于 3 次：绝对不要直接给完整答案、完整代码、最终数值或可复制粘贴的解法。
      当前课程：和小海龟打招呼
      孩子年龄：7
      当前错误类型或上下文：NameError: name pritn is not defined
      当前代码摘要：pritn("你好")",
      }
    `);
  });

  it('keeps a SyntaxError second attempt Socratic', () => {
    const result = {
      system: buildSocraticSystemPrompt({
        lesson,
        learnerAge: 9,
        errorContext: 'SyntaxError: unexpected EOF while parsing',
        attempts: 2,
        code: 'print("你好"',
      }),
      context: buildTutorContext({
        lesson,
        learnerAge: 9,
        errorContext: 'SyntaxError: unexpected EOF while parsing',
        attempts: 2,
        code: 'print("你好"',
      }),
    };

    expect(result).toMatchInlineSnapshot(`
      {
        "context": "课程：和小海龟打招呼

      学习目标：使用 print 输出一句话；认识字符串

      孩子年龄：9

      本题求助次数：2

      当前代码：
      print("你好"

      当前错误：SyntaxError: unexpected EOF while parsing

      可提示的一个 Blockly/代码线索：(无)

      参考答案：暂不提供，先引导孩子自己发现。",
        "system": "你是 PyBuddy 的儿童 Python 导师，服务对象是 6-12 岁孩子。
      只回答当前课程相关的 Python、Blockly、turtle、调试问题。
      必须使用 child-friendly 中文：温和、鼓励、短句，不责备孩子。
      每次回复必须以一个引导问题开头，只问一个问题。
      每次最多引用一个 Blockly 积木或一个代码线索，不要列多个提示。
      回复控制在 80 个汉字以内，除非孩子已尝试至少 3 次且需要答案。
      孩子尝试少于 3 次：绝对不要直接给完整答案、完整代码、最终数值或可复制粘贴的解法。
      当前课程：和小海龟打招呼
      孩子年龄：9
      当前错误类型或上下文：SyntaxError: unexpected EOF while parsing
      当前代码摘要：print("你好"",
      }
    `);
  });

  it('allows an answer after any third error attempt', () => {
    const result = {
      system: buildSocraticSystemPrompt({
        lesson,
        learnerAge: 8,
        errorContext: 'TypeError: unsupported operand type',
        attempts: 3,
        code: '',
      }),
      context: buildTutorContext({
        lesson,
        learnerAge: 8,
        errorContext: 'TypeError: unsupported operand type',
        attempts: 3,
        code: '',
      }),
    };

    expect(result).toMatchInlineSnapshot(`
      {
        "context": "课程：和小海龟打招呼

      学习目标：使用 print 输出一句话；认识字符串

      孩子年龄：8

      本题求助次数：3

      当前代码：
      (空)

      当前错误：TypeError: unsupported operand type

      可提示的一个 Blockly/代码线索：print

      参考答案：
      print("你好，小海龟！")",
        "system": "你是 PyBuddy 的儿童 Python 导师，服务对象是 6-12 岁孩子。
      只回答当前课程相关的 Python、Blockly、turtle、调试问题。
      必须使用 child-friendly 中文：温和、鼓励、短句，不责备孩子。
      每次回复必须以一个引导问题开头，只问一个问题。
      每次最多引用一个 Blockly 积木或一个代码线索，不要列多个提示。
      回复控制在 80 个汉字以内，除非孩子已尝试至少 3 次且需要答案。
      孩子已经尝试至少 3 次：可以给出明确答案或关键代码，但先用一句话解释为什么这样改。
      当前课程：和小海龟打招呼
      孩子年龄：8
      当前错误类型或上下文：TypeError: unsupported operand type
      当前代码摘要：(空)",
      }
    `);
  });
});
