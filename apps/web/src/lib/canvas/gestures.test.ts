import { describe, expect, it } from "vitest";
import { finishGesture, moveGesture, type Gesture } from "./gestures";
import type { WhiteboardItem } from "./whiteboard";

const view = { x: 0, y: 0, zoom: 1 };
const note = (id: string, x: number, y: number): WhiteboardItem => ({
  id,
  kind: "sticky",
  x,
  y,
  w: 100,
  h: 80,
  z: 1,
  text: "",
  color: null,
  fill: null,
  rotation: 0,
  shape: null,
  src: null,
  taskId: null,
});

describe("moveGesture", () => {
  it("pans the view with the pointer", () => {
    const gesture: Gesture = { kind: "pan", pointerId: 1, startX: 10, startY: 10, origin: { x: 5, y: 5, zoom: 1 } };
    expect(moveGesture(gesture, { x: 40, y: 20 }, view, false, [])?.view).toEqual({ x: 35, y: 15, zoom: 1 });
  });

  it("ignores a move shorter than the threshold, so a click stays a click", () => {
    const gesture: Gesture = {
      kind: "move",
      pointerId: 1,
      startWorld: { x: 100, y: 100 },
      originals: { a: { x: 100, y: 100, w: 100, h: 80 } },
      moved: false,
    };
    expect(moveGesture(gesture, { x: 101, y: 101 }, view, false, [note("a", 100, 100)])).toBeNull();
  });

  it("moves the selection and leaves ghosts behind on the first real move", () => {
    const gesture: Gesture = {
      kind: "move",
      pointerId: 1,
      startWorld: { x: 100, y: 100 },
      originals: { a: { x: 100, y: 100, w: 100, h: 80 } },
      moved: false,
    };
    const update = moveGesture(gesture, { x: 150, y: 140 }, view, false, [note("a", 100, 100)]);
    expect(update?.overrides).toEqual({ a: { x: 150, y: 140 } });
    expect(update?.ghosts).toEqual([{ box: { x: 100, y: 100, w: 100, h: 80 }, rotation: 0 }]);
    expect(update?.gesture).toMatchObject({ moved: true });

    const later = moveGesture(update!.gesture, { x: 160, y: 140 }, view, false, [note("a", 100, 100)]);
    expect(later?.ghosts).toBeUndefined();
  });

  it("never makes a resize smaller than 24, and keeps the top-left corner where it was", () => {
    const gesture: Gesture = {
      kind: "resize",
      pointerId: 1,
      id: "a",
      startWorld: { x: 200, y: 200 },
      original: { x: 100, y: 100, w: 100, h: 80 },
      rotation: 0,
    };
    expect(moveGesture(gesture, { x: 0, y: 0 }, view, false, [])?.overrides).toEqual({ a: { x: 100, y: 100, w: 24, h: 24 } });
  });

  it("resizes a rotated item along its own axes, so its handle follows the pointer", () => {
    const gesture: Gesture = {
      kind: "resize",
      pointerId: 1,
      id: "a",
      startWorld: { x: 0, y: 0 },
      original: { x: 0, y: 0, w: 200, h: 100 },
      rotation: 90,
    };
    const box = moveGesture(gesture, { x: 0, y: 50 }, view, false, [])?.overrides?.a;
    expect(box?.w).toBeCloseTo(250);
    expect(box?.h).toBeCloseTo(100);
  });

  it("selects every item the marquee touches, keeping what was already selected", () => {
    const items = [note("a", 100, 100), note("b", 260, 100), note("c", 600, 500)];
    const gesture: Gesture = { kind: "marquee", pointerId: 1, startWorld: { x: 60, y: 60 }, base: ["c"] };
    const update = moveGesture(gesture, { x: 420, y: 260 }, view, false, items);
    expect(update?.marquee).toEqual({ x: 60, y: 60, w: 360, h: 200 });
    expect(update?.selected?.sort()).toEqual(["a", "b", "c"]);
  });

  it("grows a drawn shape with the pointer and keeps a short trail", () => {
    const gesture: Gesture = {
      kind: "draw",
      pointerId: 1,
      startWorld: { x: 10, y: 10 },
      shape: "rect",
      end: { x: 10, y: 10 },
      trail: [{ x: 10, y: 10 }],
    };
    const update = moveGesture(gesture, { x: 70, y: 40 }, view, false, []);
    expect(update?.draft).toEqual({ x: 10, y: 10, w: 60, h: 30, shape: "rect" });
    expect(update?.gesture).toMatchObject({ end: { x: 70, y: 40 } });
  });
});

describe("finishGesture", () => {
  it("saves a move as one step, and undoes it to the starting place", () => {
    const gesture: Gesture = {
      kind: "move",
      pointerId: 1,
      startWorld: { x: 0, y: 0 },
      originals: { a: { x: 100, y: 100, w: 100, h: 80 } },
      moved: true,
    };
    expect(finishGesture(gesture, { a: { x: 130, y: 120 } })).toEqual({
      kind: "commit",
      ops: [{ type: "update", id: "a", patch: { x: 130, y: 120 } }],
      undo: [{ type: "update", id: "a", patch: { x: 100, y: 100 } }],
    });
  });

  it("saves nothing for a click that never moved", () => {
    const gesture: Gesture = {
      kind: "move",
      pointerId: 1,
      startWorld: { x: 0, y: 0 },
      originals: { a: { x: 100, y: 100, w: 100, h: 80 } },
      moved: false,
    };
    expect(finishGesture(gesture, {})).toEqual({ kind: "none" });
  });

  it("places a click-drawn shape at its default size", () => {
    const gesture: Gesture = { kind: "draw", pointerId: 1, startWorld: { x: 50, y: 60 }, shape: "rect", end: { x: 51, y: 61 }, trail: [] };
    const result = finishGesture(gesture, {});
    expect(result).toMatchObject({ kind: "create", shape: "rect", box: { x: 50, y: 60 } });
    expect(result.kind === "create" && result.box.w > 0 && result.box.h > 0).toBe(true);
  });

  it("keeps a dragged line as its own length, in the direction it was drawn", () => {
    const gesture: Gesture = { kind: "draw", pointerId: 1, startWorld: { x: 50, y: 60 }, shape: "line", end: { x: 90, y: 20 }, trail: [] };
    expect(finishGesture(gesture, {})).toEqual({ kind: "create", shape: "line", box: { x: 50, y: 60, w: 40, h: -40 } });
  });

  it("saves a rotation and undoes it to the original angle", () => {
    const gesture: Gesture = { kind: "rotate", pointerId: 1, id: "a", centre: { x: 0, y: 0 }, original: 15 };
    expect(finishGesture(gesture, { a: { rotation: 45 } })).toEqual({
      kind: "commit",
      ops: [{ type: "update", id: "a", patch: { rotation: 45 } }],
      undo: [{ type: "update", id: "a", patch: { rotation: 15 } }],
    });
  });

  it("saves a resize as one step and undoes it to the original box", () => {
    const gesture: Gesture = {
      kind: "resize",
      pointerId: 1,
      id: "a",
      startWorld: { x: 0, y: 0 },
      original: { x: 1, y: 2, w: 3, h: 4 },
      rotation: 0,
    };
    expect(finishGesture(gesture, { a: { w: 50 } })).toEqual({
      kind: "commit",
      ops: [{ type: "update", id: "a", patch: { w: 50 } }],
      undo: [{ type: "update", id: "a", patch: { x: 1, y: 2, w: 3, h: 4 } }],
    });
  });

  it("saves an endpoint move as one step and undoes it to the original box", () => {
    const gesture: Gesture = {
      kind: "endpoint",
      pointerId: 1,
      id: "a",
      which: "end",
      startWorld: { x: 0, y: 0 },
      original: { x: 1, y: 2, w: 3, h: 4 },
    };
    expect(finishGesture(gesture, { a: { w: 9 } })).toEqual({
      kind: "commit",
      ops: [{ type: "update", id: "a", patch: { w: 9 } }],
      undo: [{ type: "update", id: "a", patch: { x: 1, y: 2, w: 3, h: 4 } }],
    });
  });

  it("saves nothing for a resize, rotation or endpoint that changed no item", () => {
    const resize: Gesture = {
      kind: "resize",
      pointerId: 1,
      id: "a",
      startWorld: { x: 0, y: 0 },
      original: { x: 0, y: 0, w: 1, h: 1 },
      rotation: 0,
    };
    const rotate: Gesture = { kind: "rotate", pointerId: 1, id: "a", centre: { x: 0, y: 0 }, original: 0 };
    const endpoint: Gesture = {
      kind: "endpoint",
      pointerId: 1,
      id: "a",
      which: "start",
      startWorld: { x: 0, y: 0 },
      original: { x: 0, y: 0, w: 1, h: 1 },
    };
    expect(finishGesture(resize, {})).toEqual({ kind: "none" });
    expect(finishGesture(rotate, {})).toEqual({ kind: "none" });
    expect(finishGesture(endpoint, {})).toEqual({ kind: "none" });
  });

  it("saves nothing for a move that was never moved or has nothing to move", () => {
    const moved: Gesture = { kind: "move", pointerId: 1, startWorld: { x: 0, y: 0 }, originals: {}, moved: true };
    expect(finishGesture(moved, {})).toEqual({ kind: "none" });
  });

  it("saves nothing for a pan or a marquee, which change only the view or the selection", () => {
    const pan: Gesture = { kind: "pan", pointerId: 1, startX: 0, startY: 0, origin: view };
    const marquee: Gesture = { kind: "marquee", pointerId: 1, startWorld: { x: 0, y: 0 }, base: [] };
    expect(finishGesture(pan, {})).toEqual({ kind: "none" });
    expect(finishGesture(marquee, {})).toEqual({ kind: "none" });
  });

  it("places a dragged rectangle with a positive size, whichever way it was drawn", () => {
    const gesture: Gesture = {
      kind: "draw",
      pointerId: 1,
      startWorld: { x: 100, y: 100 },
      shape: "rect",
      end: { x: 40, y: 60 },
      trail: [],
    };
    expect(finishGesture(gesture, {})).toEqual({ kind: "create", shape: "rect", box: { x: 40, y: 60, w: 60, h: 40 } });
  });

  it("places a click-drawn line as a flat line at its default width", () => {
    const gesture: Gesture = { kind: "draw", pointerId: 1, startWorld: { x: 5, y: 6 }, shape: "line", end: { x: 5, y: 6 }, trail: [] };
    const result = finishGesture(gesture, {});
    expect(result).toMatchObject({ kind: "create", shape: "line", box: { x: 5, y: 6, h: 0 } });
  });
});

describe("moveGesture for the other handles", () => {
  it("turns a rotation to follow the pointer, and snaps it to 15 degrees with Shift", () => {
    const gesture: Gesture = { kind: "rotate", pointerId: 1, id: "a", centre: { x: 0, y: 0 }, original: 0 };
    const free = moveGesture(gesture, { x: 10, y: 1 }, view, false, []);
    const snapped = moveGesture(gesture, { x: 10, y: 1 }, view, true, []);
    expect(free?.overrides?.a.rotation).toBeCloseTo(95.71, 1);
    expect(snapped?.overrides?.a.rotation).toBe(90);
  });

  it("moves a line's start, changing its origin and shortening its offset", () => {
    const gesture: Gesture = {
      kind: "endpoint",
      pointerId: 1,
      id: "a",
      which: "start",
      startWorld: { x: 0, y: 0 },
      original: { x: 10, y: 10, w: 50, h: 20 },
    };
    expect(moveGesture(gesture, { x: 5, y: 5 }, view, false, [])?.overrides).toEqual({ a: { x: 15, y: 15, w: 45, h: 15 } });
  });

  it("moves a line's end, changing only its offset", () => {
    const gesture: Gesture = {
      kind: "endpoint",
      pointerId: 1,
      id: "a",
      which: "end",
      startWorld: { x: 0, y: 0 },
      original: { x: 10, y: 10, w: 50, h: 20 },
    };
    expect(moveGesture(gesture, { x: 5, y: 5 }, view, false, [])?.overrides).toEqual({ a: { w: 55, h: 25 } });
  });
});
