export type TurtleCommandName =
  | 'forward'
  | 'backward'
  | 'right'
  | 'left'
  | 'penup'
  | 'pendown'
  | 'color'
  | 'pencolor'
  | 'fillcolor'
  | 'goto'
  | 'circle'
  | 'pensize'
  | 'speed'
  | 'dot';

export type TurtleCommandArgument = string | number | boolean | null;

export interface TurtleCommand {
  readonly name: TurtleCommandName;
  readonly args: readonly TurtleCommandArgument[];
}

export interface TurtleReplay {
  readonly commands: readonly TurtleCommand[];
  readonly screenshot?: string;
  readonly timestamp: number;
}

export interface TurtleRunSummary {
  readonly imported: boolean;
  readonly created: boolean;
  readonly movementCount: number;
  readonly turnCount: number;
  readonly circleCount: number;
  readonly colorCount: number;
  readonly penCount: number;
  readonly repeatCount: number;
}

export interface RunResult {
  readonly output: string[];
  readonly error: string | null;
  readonly canvasData: string | null;
  readonly executionTime: number;
  readonly turtleSummary?: TurtleRunSummary;
  readonly turtleCommands?: readonly TurtleCommand[];
}

export interface TutorMessage {
  readonly role: 'user' | 'assistant';
  readonly content: string;
  readonly timestamp: Date;
}
