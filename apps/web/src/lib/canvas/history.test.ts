import { describe, expect, it } from "vitest";
import { EMPTY_HISTORY, HISTORY_LIMIT, afterRedo, afterUndo, nextRedo, nextUndo, recordStep } from "./history";
import type { CanvasOp } from "./whiteboard";

const step = (id: string) => ({
  undo: [{ type: "delete", id } as CanvasOp],
  redo: [{ type: "create", item: { id } as never } as CanvasOp],
});

describe("whiteboard history", () => {
  it("moves the newest step from undo to redo and back", () => {
    let history = recordStep(EMPTY_HISTORY, step("a"));
    history = recordStep(history, step("b"));
    expect(nextUndo(history)).toEqual(step("b"));
    history = afterUndo(history);
    expect(nextUndo(history)).toEqual(step("a"));
    expect(nextRedo(history)).toEqual(step("b"));
    history = afterRedo(history);
    expect(nextRedo(history)).toBeUndefined();
    expect(history.undo).toHaveLength(2);
  });

  it("clears what could be redone once a new step is recorded", () => {
    let history = afterUndo(recordStep(EMPTY_HISTORY, step("a")));
    history = recordStep(history, step("b"));
    expect(history.redo).toEqual([]);
  });

  it("does nothing when there is nothing to undo or redo", () => {
    expect(afterUndo(EMPTY_HISTORY)).toBe(EMPTY_HISTORY);
    expect(afterRedo(EMPTY_HISTORY)).toBe(EMPTY_HISTORY);
  });

  it("keeps only the most recent steps", () => {
    let history = EMPTY_HISTORY;
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) history = recordStep(history, step(String(i)));
    expect(history.undo).toHaveLength(HISTORY_LIMIT);
    expect(nextUndo(history)).toEqual(step(String(HISTORY_LIMIT + 4)));
  });
});
