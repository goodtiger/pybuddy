import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_NOTEBOOK_STORAGE_KEY, useErrorNotebookStore } from '@/store/error-notebook-store';

describe('useErrorNotebookStore', () => {
  beforeEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
    useErrorNotebookStore.setState({ errors: [] });
  });

  it('starts with empty errors', () => {
    expect(useErrorNotebookStore.getState().errors).toHaveLength(0);
  });

  it('adds a new error', () => {
    useErrorNotebookStore.getState().addError('lesson_001', 'print("hello")', 'missing-token', '还差 print');

    const errors = useErrorNotebookStore.getState().errors;
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      lessonId: 'lesson_001',
      code: 'print("hello")',
      errorType: 'missing-token',
      message: '还差 print',
      count: 1,
    });
    expect(errors[0].id).toBeDefined();
    expect(errors[0].timestamp).toBeGreaterThan(0);
  });

  it('increments count and keeps the latest code and message for the same lesson and error type', () => {
    useErrorNotebookStore.getState().addError('lesson_001', 'print("hello")', 'missing-token', '还差 print');
    useErrorNotebookStore.getState().addError('lesson_001', 'print("world")', 'missing-token', '还差 name');
    useErrorNotebookStore.getState().addError('lesson_001', 'print("test")', 'missing-token', '还差 output');

    const errors = useErrorNotebookStore.getState().errors;
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({
      code: 'print("test")',
      message: '还差 output',
      count: 3,
    });
  });

  it('creates separate entries for different error types', () => {
    useErrorNotebookStore.getState().addError('lesson_001', 'print("hello")', 'missing-token', '还差 print');
    useErrorNotebookStore.getState().addError('lesson_001', 'for i in range(10)', 'blocked-token', '不能用 for');

    const errors = useErrorNotebookStore.getState().errors;
    expect(errors).toHaveLength(2);
    expect(errors.find((error) => error.errorType === 'missing-token')).toBeDefined();
    expect(errors.find((error) => error.errorType === 'blocked-token')).toBeDefined();
  });

  it('creates separate entries for different lessons', () => {
    useErrorNotebookStore.getState().addError('lesson_001', 'print("hello")', 'missing-token', '还差 print');
    useErrorNotebookStore.getState().addError('lesson_002', 'for i in range(10)', 'missing-token', '还差 for');

    const errors = useErrorNotebookStore.getState().errors;
    expect(errors).toHaveLength(2);
    expect(errors.find((error) => error.lessonId === 'lesson_001')).toBeDefined();
    expect(errors.find((error) => error.lessonId === 'lesson_002')).toBeDefined();
  });

  it('getTopErrors returns sorted by count descending', () => {
    useErrorNotebookStore.getState().addError('lesson_001', 'code1', 'error-a', 'message1');
    useErrorNotebookStore.getState().addError('lesson_001', 'code2', 'error-b', 'message2');
    useErrorNotebookStore.getState().addError('lesson_001', 'code3', 'error-b', 'message3');
    useErrorNotebookStore.getState().addError('lesson_001', 'code4', 'error-c', 'message4');
    useErrorNotebookStore.getState().addError('lesson_001', 'code5', 'error-c', 'message5');
    useErrorNotebookStore.getState().addError('lesson_001', 'code6', 'error-c', 'message6');

    const top3 = useErrorNotebookStore.getState().getTopErrors(3);

    expect(top3).toHaveLength(3);
    expect(top3[0].errorType).toBe('error-c');
    expect(top3[1].errorType).toBe('error-b');
    expect(top3[2].errorType).toBe('error-a');
  });

  it('getTopErrors respects n parameter', () => {
    useErrorNotebookStore.getState().addError('lesson_001', 'code1', 'error-a', 'message1');
    useErrorNotebookStore.getState().addError('lesson_001', 'code2', 'error-b', 'message2');
    useErrorNotebookStore.getState().addError('lesson_001', 'code3', 'error-c', 'message3');

    expect(useErrorNotebookStore.getState().getTopErrors(2)).toHaveLength(2);
    expect(useErrorNotebookStore.getState().getTopErrors(10)).toHaveLength(3);
  });

  it('clearErrors resets all errors', () => {
    useErrorNotebookStore.getState().addError('lesson_001', 'code1', 'error-a', 'message1');
    useErrorNotebookStore.getState().addError('lesson_001', 'code2', 'error-b', 'message2');

    expect(useErrorNotebookStore.getState().errors).toHaveLength(2);

    useErrorNotebookStore.getState().clearErrors();

    expect(useErrorNotebookStore.getState().errors).toHaveLength(0);
  });

  it('persists notebook errors to localStorage', () => {
    useErrorNotebookStore.getState().addError('lesson_001', 'code1', 'missing-token', '还差 print');

    const persisted = window.localStorage.getItem(ERROR_NOTEBOOK_STORAGE_KEY);
    expect(persisted).toContain('lesson_001');
    expect(persisted).toContain('missing-token');
  });
});
