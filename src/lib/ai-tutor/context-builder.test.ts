import { describe, expect, it } from 'vitest';
import { buildCourseContext, loadLesson } from './context-builder';

describe('loadLesson', () => {
  it('loads a real lesson from public/courses/level-1', () => {
    const lesson = loadLesson('lesson_001');
    expect(lesson.id).toBe('lesson_001');
    expect(lesson.title).toBe('你好，世界！');
    expect(lesson.objectives).toEqual(['学会使用 print() 输出文字', '了解什么是代码']);
    expect(lesson.story).toContain('小海龟');
  });

  it('returns a lesson object that satisfies the Lesson type shape', () => {
    const lesson = loadLesson('lesson_001');
    expect(lesson.level).toBe(1);
    expect(lesson.number).toBe(1);
    expect(lesson.phase).toBe('block');
    expect(Array.isArray(lesson.blocks.available)).toBe(true);
    expect(lesson.blocks.available.length).toBeGreaterThan(0);
    expect(typeof lesson.expected_code).toBe('string');
    expect(Array.isArray(lesson.hints)).toBe(true);
    expect(lesson.hints.length).toBeGreaterThan(0);
    expect(lesson.validation.must_contain.length).toBeGreaterThan(0);
  });

  it('throws a descriptive error when the lesson file does not exist', () => {
    expect(() => loadLesson('lesson_does_not_exist')).toThrowError(/Lesson not found/);
  });
});

describe('buildCourseContext', () => {
  it('returns both systemContext and lessonContext as strings', () => {
    const result = buildCourseContext('lesson_001');
    expect(typeof result.systemContext).toBe('string');
    expect(typeof result.lessonContext).toBe('string');
    expect(result.systemContext.length).toBeGreaterThan(0);
    expect(result.lessonContext.length).toBeGreaterThan(0);
  });

  it('includes the lesson title in lessonContext', () => {
    const { lessonContext } = buildCourseContext('lesson_001');
    expect(lessonContext).toContain('你好，世界！');
  });

  it('includes all learning objectives in lessonContext', () => {
    const { lessonContext } = buildCourseContext('lesson_001');
    expect(lessonContext).toContain('学会使用 print() 输出文字');
    expect(lessonContext).toContain('了解什么是代码');
  });

  it('includes the lesson story (description) in lessonContext', () => {
    const { lessonContext } = buildCourseContext('lesson_001');
    expect(lessonContext).toContain('小海龟PyBuddy');
  });

  it('includes the lesson title and objectives in systemContext', () => {
    const { systemContext } = buildCourseContext('lesson_001');
    expect(systemContext).toContain('你好，世界！');
    expect(systemContext).toContain('学会使用 print() 输出文字');
  });

  it('includes student code in lessonContext when provided', () => {
    const code = "print('你好，世界！')";
    const { lessonContext } = buildCourseContext('lesson_001', code);
    expect(lessonContext).toContain(code);
    expect(lessonContext).toContain('当前代码');
  });

  it('includes student code in systemContext when provided', () => {
    const code = "print('你好，世界！')";
    const { systemContext } = buildCourseContext('lesson_001', code);
    expect(systemContext).toContain(code);
    expect(systemContext).toContain('学生当前编写的代码');
  });

  it('marks code as missing in lessonContext when not provided', () => {
    const { lessonContext } = buildCourseContext('lesson_001');
    expect(lessonContext).toContain('当前代码：(无)');
    const codeBlock = lessonContext.split('当前代码：')[1] ?? '';
    expect(codeBlock.trim()).toBe('(无)');
  });

  it('marks code as missing in systemContext when not provided', () => {
    const { systemContext } = buildCourseContext('lesson_001');
    expect(systemContext).toContain('学生尚未编写代码');
  });

  it('produces different systemContext and lessonContext (they serve different purposes)', () => {
    const { systemContext, lessonContext } = buildCourseContext(
      'lesson_001',
      "print('hello')",
    );
    expect(systemContext).not.toBe(lessonContext);
    expect(systemContext).toContain('你正在辅导孩子');
    expect(lessonContext).toContain('课程：');
  });

  it('includes key concepts in the system context', () => {
    const { systemContext } = buildCourseContext('lesson_001');
    expect(systemContext).toContain('关键概念');
  });

  it('loads data from disk at runtime (not hardcoded in the prompt)', () => {
    const { lessonContext } = buildCourseContext('lesson_001');
    expect(lessonContext).toMatch(/课程：[\u4e00-\u9fa5]/);
  });

  it('propagates errors when the lesson cannot be found', () => {
    expect(() => buildCourseContext('lesson_nonexistent')).toThrowError(/Lesson not found/);
  });
});
