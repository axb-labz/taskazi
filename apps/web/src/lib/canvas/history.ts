import type { CanvasOp } from "./whiteboard";

export type HistoryStep = { undo: CanvasOp[]; redo: CanvasOp[] };
export type History = { undo: HistoryStep[]; redo: HistoryStep[] };

export const EMPTY_HISTORY: History = { undo: [], redo: [] };

export const HISTORY_LIMIT = 100;

export function recordStep(history: History, step: HistoryStep): History {
  return { undo: [...history.undo, step].slice(-HISTORY_LIMIT), redo: [] };
}

export function nextUndo(history: History): HistoryStep | undefined {
  return history.undo.at(-1);
}

export function nextRedo(history: History): HistoryStep | undefined {
  return history.redo.at(-1);
}

export function afterUndo(history: History): History {
  const step = nextUndo(history);
  if (!step) return history;
  return { undo: history.undo.slice(0, -1), redo: [...history.redo, step] };
}

export function afterRedo(history: History): History {
  const step = nextRedo(history);
  if (!step) return history;
  return { undo: [...history.undo, step], redo: history.redo.slice(0, -1) };
}
