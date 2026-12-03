import type { WhiteboardTool } from "./whiteboard";

const TOOL_KEYS: Record<string, WhiteboardTool> = {
  v: "select",
  t: "text",
  n: "sticky",
  r: "rect",
  o: "ellipse",
  l: "line",
  a: "arrow",
  k: "task",
  i: "image",
};

export type KeyInput = { key: string; code: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean };

export type KeyTarget = {
  modal: boolean;

  field: boolean;

  pressable: boolean;

  control: boolean;

  arrowsOwned: boolean;
};

type KeyContext = { hasSelection: boolean; hasSingle: boolean };

type KeyAction =
  | { type: "none"; prevent: false }
  | { type: "escapeField"; prevent: false }
  | { type: "space"; prevent: true }
  | { type: "open"; prevent: true }
  | { type: "undo"; prevent: true }
  | { type: "redo"; prevent: true }
  | { type: "selectAll"; prevent: true }
  | { type: "duplicate"; prevent: true }
  | { type: "delete"; prevent: true }
  | { type: "escape"; prevent: false }
  | { type: "tool"; tool: WhiteboardTool; prevent: false }
  | { type: "nudge"; mode: "move" | "resize"; dx: number; dy: number; prevent: true }
  | { type: "pan"; dx: number; dy: number; prevent: true };

const NONE: KeyAction = { type: "none", prevent: false };
const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export function keyAction(input: KeyInput, target: KeyTarget, context: KeyContext): KeyAction {
  if (target.modal) return NONE;
  if (target.field) return input.key === "Escape" ? { type: "escapeField", prevent: false } : NONE;
  if (input.code === "Space") return target.pressable ? NONE : { type: "space", prevent: true };

  if (input.key === "Enter" && context.hasSingle && !target.control) return { type: "open", prevent: true };

  const mod = input.ctrlKey || input.metaKey;
  const key = input.key.toLowerCase();
  if (mod && key === "z") return input.shiftKey ? { type: "redo", prevent: true } : { type: "undo", prevent: true };
  if (mod && key === "y") return { type: "redo", prevent: true };
  if (mod && key === "a") return { type: "selectAll", prevent: true };
  if (mod && key === "d") return { type: "duplicate", prevent: true };
  if (input.key === "Delete" || input.key === "Backspace") return context.hasSelection ? { type: "delete", prevent: true } : NONE;
  if (input.key === "Escape") return { type: "escape", prevent: false };
  if (!mod && TOOL_KEYS[key]) return { type: "tool", tool: TOOL_KEYS[key], prevent: false };

  const arrow = ARROWS[input.key];
  if (!arrow || target.arrowsOwned) return NONE;

  if (input.altKey) return NONE;

  if (mod && input.shiftKey) {
    return context.hasSelection ? { type: "nudge", mode: "resize", dx: arrow[0], dy: arrow[1], prevent: true } : NONE;
  }
  const step = input.shiftKey ? 10 : 1;
  const [dx, dy] = [arrow[0] * step, arrow[1] * step];
  if (context.hasSelection) return { type: "nudge", mode: "move", dx, dy, prevent: true };

  const pan = input.shiftKey ? 240 : 60;

  return { type: "pan", dx: -arrow[0] * pan || 0, dy: -arrow[1] * pan || 0, prevent: true };
}
