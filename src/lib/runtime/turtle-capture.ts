import type { TurtleCommand, TurtleCommandArgument, TurtleCommandName } from '@/types/runtime';

export const TURTLE_CAPTURE_MARKER = '__PYBUDDY_TURTLE_CAPTURE__';

const TURTLE_COMMAND_ALIASES = {
  forward: 'forward',
  fd: 'forward',
  backward: 'backward',
  back: 'backward',
  bk: 'backward',
  right: 'right',
  rt: 'right',
  left: 'left',
  lt: 'left',
  penup: 'penup',
  up: 'penup',
  pu: 'penup',
  pendown: 'pendown',
  down: 'pendown',
  pd: 'pendown',
  color: 'color',
  pencolor: 'pencolor',
  fillcolor: 'fillcolor',
  goto: 'goto',
  setpos: 'goto',
  setposition: 'goto',
  circle: 'circle',
  pensize: 'pensize',
  width: 'pensize',
  speed: 'speed',
  dot: 'dot',
} as const satisfies Record<string, TurtleCommandName>;

const PYTHON_CAPTURE_PAIRS = Object.entries(TURTLE_COMMAND_ALIASES)
  .map(([methodName, commandName]) => `    ('${methodName}', '${commandName}')`)
  .join(',\n');

export const TURTLE_CAPTURE_PYTHON = `
import turtle as __pybuddy_turtle

def __pybuddy_turtle_encode(value):
    return repr(value).replace('|', ' ')

def __pybuddy_turtle_emit(command_name, args):
    print('${TURTLE_CAPTURE_MARKER}|' + command_name + '|' + '|'.join([__pybuddy_turtle_encode(arg) for arg in args]))

def __pybuddy_turtle_wrap(command_name, original, drop_self):
    def __pybuddy_turtle_wrapper(*args, **kwargs):
        __pybuddy_turtle_emit(command_name, args[1:] if drop_self else args)
        return original(*args, **kwargs)
    return __pybuddy_turtle_wrapper

for __pybuddy_method_name, __pybuddy_command_name in [
${PYTHON_CAPTURE_PAIRS}
]:
    if hasattr(__pybuddy_turtle, __pybuddy_method_name):
        setattr(
            __pybuddy_turtle,
            __pybuddy_method_name,
            __pybuddy_turtle_wrap(__pybuddy_command_name, getattr(__pybuddy_turtle, __pybuddy_method_name), False)
        )

if hasattr(__pybuddy_turtle, 'Turtle'):
    for __pybuddy_method_name, __pybuddy_command_name in [
${PYTHON_CAPTURE_PAIRS}
    ]:
        if hasattr(__pybuddy_turtle.Turtle, __pybuddy_method_name):
            setattr(
                __pybuddy_turtle.Turtle,
                __pybuddy_method_name,
                __pybuddy_turtle_wrap(__pybuddy_command_name, getattr(__pybuddy_turtle.Turtle, __pybuddy_method_name), True)
            )
`;

export interface TurtleCaptureAdapter {
  record: (command: TurtleCommand) => void;
}

export interface ParsedTurtleOutput {
  readonly output: string[];
  readonly commands: readonly TurtleCommand[];
}

export function recordTurtleCommand(
  adapter: TurtleCaptureAdapter,
  name: TurtleCommandName,
  args: readonly TurtleCommandArgument[]
) {
  adapter.record({ name, args });
}

export function parseCapturedTurtleOutput(output: readonly string[]): ParsedTurtleOutput {
  const commands: TurtleCommand[] = [];
  const visibleLines: string[] = [];

  for (const line of output.join('').split('\n')) {
    if (line.startsWith(`${TURTLE_CAPTURE_MARKER}|`)) {
      const command = parseCaptureLine(line);
      if (command) commands.push(command);
      continue;
    }
    visibleLines.push(line);
  }

  const visibleOutput = visibleLines.join('\n');

  return {
    output: visibleOutput ? [visibleOutput] : [],
    commands,
  };
}

function parseCaptureLine(line: string): TurtleCommand | null {
  const [, rawName, ...rawArgs] = line.split('|');
  const name = toTurtleCommandName(rawName);
  if (!name) return null;

  return {
    name,
    args: rawArgs.filter((arg) => arg !== '').map(parseArgument),
  };
}

function toTurtleCommandName(value: string | undefined): TurtleCommandName | null {
  if (!value) return null;
  switch (value) {
    case 'forward':
    case 'backward':
    case 'right':
    case 'left':
    case 'penup':
    case 'pendown':
    case 'color':
    case 'pencolor':
    case 'fillcolor':
    case 'goto':
    case 'circle':
    case 'pensize':
    case 'speed':
    case 'dot':
      return value;
    default:
      return null;
  }
}

function parseArgument(value: string): TurtleCommandArgument {
  const trimmed = value.trim();
  if (trimmed === 'True') return true;
  if (trimmed === 'False') return false;
  if (trimmed === 'None') return null;

  const numeric = Number(trimmed);
  if (trimmed !== '' && Number.isFinite(numeric)) return numeric;

  if ((trimmed.startsWith("'") && trimmed.endsWith("'")) || (trimmed.startsWith('"') && trimmed.endsWith('"'))) {
    return trimmed.slice(1, -1);
  }

  return trimmed;
}

export function withTurtleCapture(code: string) {
  return `${TURTLE_CAPTURE_PYTHON}\n${code}`;
}
