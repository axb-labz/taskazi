import type { CanvasHost } from "./canvas-host";
import { isLine } from "./item-view";
import { resizedBox, resizedItemBox, type Box, type CanvasOp, type ItemPatch, type WhiteboardItem } from "./whiteboard";

export type NudgeMode = "move" | "resize";

const NUDGE_IDLE_MS = 450;

type Burst = {
  key: string;
  mode: NudgeMode;
  originals: Record<string, Box>;
  next: Record<string, Box>;
  timer?: ReturnType<typeof setTimeout>;
};

export function createNudger(h: CanvasHost) {
  let burst: Burst | null = null;

  function adjust(dx: number, dy: number, mode: NudgeMode) {
    const targets = h.selectedItems;
    if (!targets.length) return;
    const key = `${mode}:${targets
      .map((item) => item.id)
      .sort()
      .join(",")}`;
    if (burst && burst.key !== key) void settle();
    if (!burst) {
      const originals: Record<string, Box> = Object.fromEntries(
        targets.map((item) => [item.id, { x: item.x, y: item.y, w: item.w, h: item.h }]),
      );
      burst = { key, mode, originals, next: { ...originals } };
    }
    const current = burst;
    for (const id of Object.keys(current.next)) {
      const box = current.next[id];
      current.next[id] =
        mode === "move"
          ? { ...box, x: box.x + dx, y: box.y + dy }
          : nextResizeBox(box, dx, dy, targets.find((item) => item.id === id) as WhiteboardItem);
    }
    h.overrides = {
      ...h.overrides,
      ...Object.fromEntries(Object.entries(current.next).map(([id, box]) => [id, { x: box.x, y: box.y, w: box.w, h: box.h }])),
    };
    clearTimeout(current.timer);
    current.timer = setTimeout(() => void settle(), NUDGE_IDLE_MS);
  }

  async function settle() {
    const pending = burst;
    if (!pending) return;
    burst = null;
    clearTimeout(pending.timer);
    const ids = Object.keys(pending.next);
    const fields = (box: Box) =>
      (pending.mode === "move" ? { x: box.x, y: box.y } : { x: box.x, y: box.y, w: box.w, h: box.h }) as ItemPatch;
    const first = pending.next[ids[0]];
    const message =
      ids.length > 1
        ? `${pending.mode === "move" ? "Moved" : "Resized"} ${ids.length} items`
        : pending.mode === "move"
          ? `Moved to ${Math.round(first.x)}, ${Math.round(first.y)}`
          : `Resized to ${Math.round(first.w)} by ${Math.round(first.h)}`;
    h.announce(message);
    await h.commit(
      ids.map((id) => ({ type: "update", id, patch: fields(pending.next[id]) }) as CanvasOp),
      ids.map((id) => ({ type: "update", id, patch: fields(pending.originals[id]) }) as CanvasOp),
    );
  }

  return { adjust, settle };
}

function nextResizeBox(box: Box, dx: number, dy: number, item: WhiteboardItem): Box {
  return isLine(item) ? resizedBox(box, dx, dy, true) : resizedItemBox({ ...box, rotation: item.rotation }, dx, dy);
}
