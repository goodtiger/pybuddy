import { describe, expect, it } from 'vitest';
import {
  parseCapturedTurtleOutput,
  recordTurtleCommand,
  TURTLE_CAPTURE_MARKER,
  withTurtleCapture,
} from '@/lib/runtime/turtle-capture';
import type { TurtleCommand } from '@/types/runtime';

describe('turtle command capture', () => {
  it('records a command through a mock adapter', () => {
    const commands: TurtleCommand[] = [];

    recordTurtleCommand({ record: (command) => commands.push(command) }, 'forward', [100]);

    expect(commands).toEqual([{ name: 'forward', args: [100] }]);
  });

  it('parses ordered movement and turn commands from marker output', () => {
    const parsed = parseCapturedTurtleOutput([
      `${TURTLE_CAPTURE_MARKER}|forward|80\n`,
      `${TURTLE_CAPTURE_MARKER}|right|90\n`,
      `${TURTLE_CAPTURE_MARKER}|forward|40\n`,
    ]);

    expect(parsed.commands).toEqual([
      { name: 'forward', args: [80] },
      { name: 'right', args: [90] },
      { name: 'forward', args: [40] },
    ]);
  });

  it('keeps visible print output separate from capture markers', () => {
    const parsed = parseCapturedTurtleOutput([
      'hello learner\n',
      `${TURTLE_CAPTURE_MARKER}|left|45\n`,
      'done\n',
    ]);

    expect(parsed.output).toEqual(['hello learner\ndone\n']);
    expect(parsed.commands).toEqual([{ name: 'left', args: [45] }]);
  });

  it('parses turtle argument types used by replay', () => {
    const parsed = parseCapturedTurtleOutput([
      `${TURTLE_CAPTURE_MARKER}|color|'red'\n`,
      `${TURTLE_CAPTURE_MARKER}|pendown|\n`,
      `${TURTLE_CAPTURE_MARKER}|dot|20|'blue'\n`,
    ]);

    expect(parsed.commands).toEqual([
      { name: 'color', args: ['red'] },
      { name: 'pendown', args: [] },
      { name: 'dot', args: [20, 'blue'] },
    ]);
  });

  it('ignores unknown command marker lines', () => {
    const parsed = parseCapturedTurtleOutput([
      `${TURTLE_CAPTURE_MARKER}|unknown|10\n`,
      `${TURTLE_CAPTURE_MARKER}|goto|10|20\n`,
    ]);

    expect(parsed.commands).toEqual([{ name: 'goto', args: [10, 20] }]);
  });

  it('injects wrappers before the learner code', () => {
    const code = 'import turtle\nturtle.forward(100)';
    const capturedCode = withTurtleCapture(code);

    expect(capturedCode).toContain('import turtle as __pybuddy_turtle');
    expect(capturedCode.endsWith(code)).toBe(true);
  });
});
