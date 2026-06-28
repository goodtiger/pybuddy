'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { TurtleCommand, TurtleCommandArgument } from '@/types/runtime';

type TurtlePoint = {
  readonly x: number;
  readonly y: number;
};

type TurtleState = {
  readonly position: TurtlePoint;
  readonly heading: number;
  readonly penDown: boolean;
  readonly strokeStyle: string;
  readonly lineWidth: number;
};

const INITIAL_TURTLE_STATE: TurtleState = {
  position: { x: 0, y: 0 },
  heading: 0,
  penDown: true,
  strokeStyle: '#16A34A',
  lineWidth: 3,
};

const SPEEDS = [2, 4, 6, 8, 10] as const;

export function ReplayPlayer({ commands }: { readonly commands: readonly TurtleCommand[] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(4);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    setIsPlaying(false);
    setStepIndex(0);
  }, [commands]);

  useEffect(() => {
    drawReplay(canvasRef.current, commands.slice(0, stepIndex));
  }, [commands, stepIndex]);

  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= commands.length) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setStepIndex((value) => Math.min(value + 1, commands.length));
    }, 360 / speed);

    return () => window.clearTimeout(timer);
  }, [commands.length, isPlaying, speed, stepIndex]);

  const progress = commands.length === 0 ? 0 : Math.round((stepIndex / commands.length) * 100);

  return (
    <div className="flex h-full min-h-[360px] flex-col rounded-[18px] border-2 border-[#DBEAFE] bg-gradient-to-b from-white to-[#EFF6FF] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[15px] font-quicksand font-bold text-[#3B82F6]">Replay last run</p>
          <p className="text-[12px] text-[#6B7280]">{stepIndex}/{commands.length} turtle commands · {progress}%</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="md" variant="secondary" onClick={() => setIsPlaying((value) => !value)} disabled={commands.length === 0}>
            {isPlaying ? 'Pause' : 'Play'}
          </Button>
          <Button
            size="md"
            variant="ghost"
            onClick={() => {
              setIsPlaying(false);
              setStepIndex(0);
            }}
          >
            Reset
          </Button>
          <select
            aria-label="Replay speed"
            value={speed}
            onChange={(event) => setSpeed(toReplaySpeed(event.target.value))}
            className="rounded-[12px] border-2 border-[#DBEAFE] bg-white px-3 py-2 text-[13px] font-quicksand font-bold text-[#2563EB] outline-none"
          >
            {SPEEDS.map((value) => (
              <option key={value} value={value}>
                {value}x
              </option>
            ))}
          </select>
        </div>
      </div>
      <canvas ref={canvasRef} width={900} height={560} className="min-h-0 flex-1 rounded-[16px] bg-white shadow-inner" />
    </div>
  );
}

function drawReplay(canvas: HTMLCanvasElement | null, commands: readonly TurtleCommand[]) {
  if (!canvas) return;

  const context = canvas.getContext('2d');
  if (!context) return;

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.fillStyle = '#ECFDF5';
  context.fillRect(0, 0, canvas.width, canvas.height);

  commands.reduce((state, command) => drawCommand(context, canvas, state, command), INITIAL_TURTLE_STATE);
}

function drawCommand(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  state: TurtleState,
  command: TurtleCommand
): TurtleState {
  switch (command.name) {
    case 'forward':
      return drawMovement(context, canvas, state, getNumber(command.args[0], 0));
    case 'backward':
      return drawMovement(context, canvas, state, -getNumber(command.args[0], 0));
    case 'right':
      return { ...state, heading: state.heading - getNumber(command.args[0], 0) };
    case 'left':
      return { ...state, heading: state.heading + getNumber(command.args[0], 0) };
    case 'penup':
      return { ...state, penDown: false };
    case 'pendown':
      return { ...state, penDown: true };
    case 'goto':
      return drawGoto(context, canvas, state, command.args);
    case 'circle':
      return drawCircle(context, canvas, state, getNumber(command.args[0], 0));
    case 'color':
    case 'pencolor':
      return { ...state, strokeStyle: getColor(command.args[0], state.strokeStyle) };
    case 'pensize':
      return { ...state, lineWidth: Math.max(1, getNumber(command.args[0], state.lineWidth)) };
    case 'dot':
      drawDot(context, canvas, state, command.args);
      return state;
    case 'fillcolor':
    case 'speed':
      return state;
    default:
      return state;
  }
}

function drawMovement(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement, state: TurtleState, distance: number): TurtleState {
  const radians = (state.heading * Math.PI) / 180;
  const next = {
    x: state.position.x + Math.cos(radians) * distance,
    y: state.position.y + Math.sin(radians) * distance,
  };

  drawLine(context, canvas, state, next);
  return { ...state, position: next };
}

function drawGoto(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  state: TurtleState,
  args: readonly TurtleCommandArgument[]
): TurtleState {
  const next = { x: getNumber(args[0], state.position.x), y: getNumber(args[1], state.position.y) };
  drawLine(context, canvas, state, next);
  return { ...state, position: next };
}

function drawCircle(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement, state: TurtleState, radius: number): TurtleState {
  if (!state.penDown || radius === 0) return state;

  const point = toCanvasPoint(canvas, state.position);
  context.beginPath();
  context.strokeStyle = state.strokeStyle;
  context.lineWidth = state.lineWidth;
  context.arc(point.x, point.y - radius, Math.abs(radius), 0, Math.PI * 2);
  context.stroke();
  return state;
}

function drawDot(
  context: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  state: TurtleState,
  args: readonly TurtleCommandArgument[]
) {
  const point = toCanvasPoint(canvas, state.position);
  context.beginPath();
  context.fillStyle = getColor(args[1], state.strokeStyle);
  context.arc(point.x, point.y, Math.max(4, getNumber(args[0], 10) / 2), 0, Math.PI * 2);
  context.fill();
}

function drawLine(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement, state: TurtleState, next: TurtlePoint) {
  if (!state.penDown) return;

  const start = toCanvasPoint(canvas, state.position);
  const end = toCanvasPoint(canvas, next);
  context.beginPath();
  context.strokeStyle = state.strokeStyle;
  context.lineWidth = state.lineWidth;
  context.moveTo(start.x, start.y);
  context.lineTo(end.x, end.y);
  context.stroke();
}

function toCanvasPoint(canvas: HTMLCanvasElement, point: TurtlePoint): TurtlePoint {
  return {
    x: canvas.width / 2 + point.x,
    y: canvas.height / 2 - point.y,
  };
}

function getNumber(value: TurtleCommandArgument | undefined, fallback: number) {
  return typeof value === 'number' ? value : fallback;
}

function getColor(value: TurtleCommandArgument | undefined, fallback: string) {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function toReplaySpeed(value: string): (typeof SPEEDS)[number] {
  switch (value) {
    case '2':
      return 2;
    case '6':
      return 6;
    case '8':
      return 8;
    case '10':
      return 10;
    case '4':
    default:
      return 4;
  }
}
