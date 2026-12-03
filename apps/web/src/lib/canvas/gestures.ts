import {
  defaultSize,
  itemsInBox,
  normalizeBox,
  rotationFor,
  screenToWorld,
  type Box,
  type CanvasOp,
  type CanvasShape,
  type ItemPatch,
  type View,
  type WhiteboardItem,
  resizedItemBox,
} from "./whiteboard";

type Point = { x: number; y: number };
type Ghost = { box: Box; rotation: number };
export type Draft = { x: number; y: number; w: number; h: number; shape: CanvasShape };

export type Gesture =
  | { kind: "pan"; pointerId: number; startX: number; startY: number; origin: View }
  | { kind: "move"; pointerId: number; startWorld: Point; originals: Record<string, Box>; moved: boolean }
  | { kind: "resize"; pointerId: number; id: string; startWorld: Point; original: Box; rotation: number }
  | { kind: "marquee"; pointerId: number; startWorld: Point; base: string[] }
  | { kind: "rotate"; pointerId: number; id: string; centre: Point; original: number }
  | { kind: "endpoint"; pointerId: number; id: string; which: "start" | "end"; startWorld: Point; original: Box }
  | { kind: "draw"; pointerId: number; startWorld: Point; shape: CanvasShape; end: Point; trail: Point[] };

type Update = {
  gesture: Gesture;
  view?: View;
  overrides?: Record<string, ItemPatch>;
  ghosts?: Ghost[];
  selected?: string[];
  marquee?: Box;
  draft?: Draft;
  trail?: Point[];
};

const MOVE_THRESHOLD_PX = 3;

const TRAIL_POINTS = 24;

export function moveGesture(gesture: Gesture, screen: Point, view: View, shift: boolean, items: WhiteboardItem[]): Update | null {
  const world = screenToWorld(view, screen.x, screen.y);
  if (gesture.kind === "pan") {
    return {
      gesture,
      view: { ...gesture.origin, x: gesture.origin.x + (screen.x - gesture.startX), y: gesture.origin.y + (screen.y - gesture.startY) },
    };
  }
  if (gesture.kind === "move") {
    const dx = world.x - gesture.startWorld.x;
    const dy = world.y - gesture.startWorld.y;
    if (!gesture.moved && Math.hypot(dx, dy) * view.zoom < MOVE_THRESHOLD_PX) return null;
    const overrides: Record<string, ItemPatch> = {};
    for (const [id, box] of Object.entries(gesture.originals)) overrides[id] = { x: box.x + dx, y: box.y + dy };
    const update: Update = { gesture: { ...gesture, moved: true }, overrides };
    if (!gesture.moved) {
      update.ghosts = Object.entries(gesture.originals).map(([id, box]) => ({
        box,
        rotation: items.find((item) => item.id === id)?.rotation ?? 0,
      }));
    }
    return update;
  }
  if (gesture.kind === "resize") {
    const dx = world.x - gesture.startWorld.x;
    const dy = world.y - gesture.startWorld.y;
    const box = resizedItemBox({ ...gesture.original, rotation: gesture.rotation }, dx, dy);
    return { gesture, overrides: { [gesture.id]: box } };
  }
  if (gesture.kind === "rotate") {
    return { gesture, overrides: { [gesture.id]: { rotation: rotationFor(gesture.centre, world, shift) } } };
  }
  if (gesture.kind === "endpoint") {
    const dx = world.x - gesture.startWorld.x;
    const dy = world.y - gesture.startWorld.y;
    const o = gesture.original;

    const patch: ItemPatch =
      gesture.which === "start" ? { x: o.x + dx, y: o.y + dy, w: o.w - dx, h: o.h - dy } : { w: o.w + dx, h: o.h + dy };
    return { gesture, overrides: { [gesture.id]: patch } };
  }
  if (gesture.kind === "marquee") {
    const marquee = normalizeBox(gesture.startWorld.x, gesture.startWorld.y, world.x, world.y);
    return { gesture, marquee, selected: [...new Set([...gesture.base, ...itemsInBox(items, marquee)])] };
  }

  const trail = [...gesture.trail.slice(-TRAIL_POINTS), world];
  return {
    gesture: { ...gesture, end: world, trail },
    trail,
    draft: {
      x: gesture.startWorld.x,
      y: gesture.startWorld.y,
      w: world.x - gesture.startWorld.x,
      h: world.y - gesture.startWorld.y,
      shape: gesture.shape,
    },
  };
}

export type Finish =
  { kind: "none" } | { kind: "commit"; ops: CanvasOp[]; undo: CanvasOp[] } | { kind: "create"; box: Box; shape: CanvasShape };

export function finishGesture(finished: Gesture, overrides: Record<string, ItemPatch>): Finish {
  if (finished.kind === "move") {
    if (!finished.moved) return { kind: "none" };
    const patches = Object.entries(overrides);
    if (!patches.length) return { kind: "none" };
    return {
      kind: "commit",
      ops: patches.map(([id, patch]) => ({ type: "update", id, patch }) as CanvasOp),
      undo: patches.map(
        ([id]) => ({ type: "update", id, patch: { x: finished.originals[id].x, y: finished.originals[id].y } }) as CanvasOp,
      ),
    };
  }
  if (finished.kind === "resize") {
    const patch = overrides[finished.id];
    if (!patch) return { kind: "none" };
    const { original } = finished;
    return {
      kind: "commit",
      ops: [{ type: "update", id: finished.id, patch }],
      undo: [{ type: "update", id: finished.id, patch: { x: original.x, y: original.y, w: original.w, h: original.h } }],
    };
  }
  if (finished.kind === "rotate") {
    const patch = overrides[finished.id];
    if (!patch) return { kind: "none" };
    return {
      kind: "commit",
      ops: [{ type: "update", id: finished.id, patch }],
      undo: [{ type: "update", id: finished.id, patch: { rotation: finished.original } }],
    };
  }
  if (finished.kind === "endpoint") {
    const patch = overrides[finished.id];
    if (!patch) return { kind: "none" };
    const o = finished.original;
    return {
      kind: "commit",
      ops: [{ type: "update", id: finished.id, patch }],
      undo: [{ type: "update", id: finished.id, patch: { x: o.x, y: o.y, w: o.w, h: o.h } }],
    };
  }
  if (finished.kind === "draw") {
    const dx = finished.end.x - finished.startWorld.x;
    const dy = finished.end.y - finished.startWorld.y;
    const isLine = finished.shape === "line" || finished.shape === "arrow";

    const small = Math.abs(dx) < 4 && Math.abs(dy) < 4;
    const size = defaultSize("shape", finished.shape);
    const start = finished.startWorld;
    if (isLine)
      return {
        kind: "create",
        shape: finished.shape,
        box: small ? { x: start.x, y: start.y, w: size.w, h: 0 } : { x: start.x, y: start.y, w: dx, h: dy },
      };
    return {
      kind: "create",
      shape: finished.shape,
      box: small ? { x: start.x, y: start.y, w: size.w, h: size.h } : normalizeBox(start.x, start.y, finished.end.x, finished.end.y),
    };
  }
  return { kind: "none" };
}
