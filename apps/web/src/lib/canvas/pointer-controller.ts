import { finishGesture, moveGesture, type Gesture } from "./gestures";
import { isLine } from "./item-view";
import { newItem } from "./operations";
import { pinchView, startPinch, type Pinch } from "./pinch";
import type { CanvasHost } from "./canvas-host";
import { defaultSize, INK_COLORS, screenToWorld, STICKY_COLORS, type Box, type CanvasShape, type WhiteboardItem } from "./whiteboard";

export function createPointerController(h: CanvasHost) {
  const touchPoints = new Map<number, { sx: number; sy: number }>();
  let pinch: Pinch | null = null;
  let lastTap: { id: string; time: number } | null = null;
  let lastTouchAt = -Infinity;

  let pointerFocus = false;

  function startGesture(next: Gesture) {
    h.gesture = next;
    h.capturePointer(next.pointerId);
  }

  function beginPinch() {
    h.gesture = null;
    h.overrides = {};
    h.ghosts = [];
    h.marquee = null;
    h.draft = null;
    h.trail = [];
    const [a, b] = [...touchPoints.values()].map((point) => ({ x: point.sx, y: point.sy }));
    pinch = startPinch(a, b, h.view);
  }

  function applyPinch() {
    if (!pinch) return;
    const [a, b] = [...touchPoints.values()].map((point) => ({ x: point.sx, y: point.sy }));
    h.view = pinchView(pinch, a, b);
  }

  function down(event: PointerEvent) {
    const target = event.target as HTMLElement;
    pointerFocus = true;
    if (target.closest("[data-editing]")) return;
    if (h.editingId) h.finishEditing();
    h.taskPicker = null;
    void h.settleNudge();
    const { sx, sy } = h.localPoint(event);
    if (event.pointerType === "touch") {
      lastTouchAt = event.timeStamp;
      touchPoints.set(event.pointerId, { sx, sy });

      if (touchPoints.size === 2) {
        beginPinch();
        return;
      }
      if (touchPoints.size > 2) return;
    }
    const world = screenToWorld(h.view, sx, sy);
    if (event.button === 1 || h.spaceDown) {
      event.preventDefault();
      startGesture({ kind: "pan", pointerId: event.pointerId, startX: sx, startY: sy, origin: h.view });
      return;
    }
    if (event.button !== 0) return;

    const single = h.single;
    const handle = target.closest("[data-handle]") as HTMLElement | null;
    if (handle && single && handle.dataset.handle === "se" && !isLine(single)) {
      startGesture({
        kind: "resize",
        pointerId: event.pointerId,
        id: single.id,
        startWorld: world,
        original: { x: single.x, y: single.y, w: single.w, h: single.h },
        rotation: single.rotation,
      });
      return;
    }
    if (handle && single && handle.dataset.handle === "rotate" && !isLine(single)) {
      startGesture({
        kind: "rotate",
        pointerId: event.pointerId,
        id: single.id,
        centre: { x: single.x + single.w / 2, y: single.y + single.h / 2 },
        original: single.rotation,
      });
      return;
    }
    if (handle && single && isLine(single) && (handle.dataset.handle === "start" || handle.dataset.handle === "end")) {
      startGesture({
        kind: "endpoint",
        pointerId: event.pointerId,
        id: single.id,
        which: handle.dataset.handle,
        startWorld: world,
        original: { x: single.x, y: single.y, w: single.w, h: single.h },
      });
      return;
    }

    const itemEl = target.closest("[data-item]") as HTMLElement | null;
    if (itemEl) {
      const id = itemEl.dataset.item as string;

      if (event.pointerType === "touch") {
        const previous = lastTap;
        lastTap = { id, time: event.timeStamp };
        if (previous && previous.id === id && event.timeStamp - previous.time < 350) {
          lastTap = null;
          h.openItem(id);
          return;
        }
      }
      h.tool = "select";
      if (event.shiftKey) h.selected = h.selected.includes(id) ? h.selected.filter((entry) => entry !== id) : [...h.selected, id];
      else if (!h.selected.includes(id)) h.selected = [id];
      if (!h.selected.includes(id)) return;
      const originals: Record<string, Box> = {};
      for (const entry of h.displayItems.filter((item) => h.selected.includes(item.id)))
        originals[entry.id] = { x: entry.x, y: entry.y, w: entry.w, h: entry.h };
      startGesture({ kind: "move", pointerId: event.pointerId, startWorld: world, originals, moved: false });
      return;
    }

    if (h.tool === "select") {
      if (event.pointerType === "touch") {
        startGesture({ kind: "pan", pointerId: event.pointerId, startX: sx, startY: sy, origin: h.view });
        return;
      }
      const base = event.shiftKey ? [...h.selected] : [];
      h.selected = base;
      h.marquee = { x: world.x, y: world.y, w: 0, h: 0 };
      startGesture({ kind: "marquee", pointerId: event.pointerId, startWorld: world, base });
      return;
    }

    if (h.tool === "rect" || h.tool === "ellipse" || h.tool === "line" || h.tool === "arrow") {
      const shape: CanvasShape = h.tool === "rect" ? "rect" : h.tool === "ellipse" ? "ellipse" : h.tool;
      h.draft = { x: world.x, y: world.y, w: 0, h: 0, shape };
      startGesture({ kind: "draw", pointerId: event.pointerId, startWorld: world, shape, end: world, trail: [world] });
      return;
    }

    if (h.tool === "sticky" || h.tool === "text") {
      const kind = h.tool === "sticky" ? "sticky" : "text";
      const size = defaultSize(kind);
      h.tool = "select";
      const item = newItem(kind, { x: world.x, y: world.y, ...size }, h.displayItems, {
        color: kind === "sticky" ? STICKY_COLORS[0] : null,
      });
      h.markFresh(item.id);
      h.optimistic = [...h.optimistic, item];
      h.selected = [item.id];
      h.editingId = item.id;
      void h.commit([{ type: "create", item }], [{ type: "delete", id: item.id }]);
      return;
    }

    if (h.tool === "task") {
      h.tool = "select";
      h.taskPicker = world;
      return;
    }

    if (h.tool === "image") {
      h.tool = "select";
      h.pendingImage = world;
      h.openFilePicker();
    }
  }

  function move(event: PointerEvent) {
    if (event.pointerType === "touch" && touchPoints.has(event.pointerId)) {
      touchPoints.set(event.pointerId, h.localPoint(event));
      if (pinch && touchPoints.size >= 2) {
        applyPinch();
        return;
      }
    }
    const gesture = h.gesture;
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const { sx, sy } = h.localPoint(event);
    const update = moveGesture(gesture, { x: sx, y: sy }, h.view, event.shiftKey, h.displayItems);
    if (!update) return;
    h.gesture = update.gesture;
    if (update.view) h.view = update.view;
    if (update.ghosts) h.ghosts = update.ghosts;
    if (update.overrides) h.overrides = update.overrides;
    if (update.selected) h.selected = update.selected;
    if (update.marquee) h.marquee = update.marquee;
    if (update.draft) h.draft = update.draft;
    if (update.trail) h.trail = update.trail;
  }

  async function up(event: PointerEvent) {
    pointerFocus = false;
    if (event.pointerType === "touch" && touchPoints.delete(event.pointerId) && pinch) {
      if (touchPoints.size < 2) pinch = null;
      return;
    }
    const gesture = h.gesture;
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    h.gesture = null;
    h.ghosts = [];
    if (gesture.kind === "marquee") {
      h.marquee = null;
      return;
    }
    if (gesture.kind === "draw") {
      h.draft = null;
      h.trail = [];
    }
    const result = finishGesture(gesture, h.overrides);
    if (result.kind === "commit") {
      await h.commit(result.ops, result.undo);
    } else if (result.kind === "create") {
      h.tool = "select";
      await h.create(newItem("shape", result.box, h.displayItems, { shape: result.shape, color: INK_COLORS[0] }));
    }
  }

  function itemUnder(clientX: number, clientY: number): WhiteboardItem | null {
    for (const element of document.elementsFromPoint(clientX, clientY)) {
      const hit = (element as HTMLElement).closest?.("[data-item]") as HTMLElement | null;
      if (hit?.dataset.item) return h.displayItems.find((entry) => entry.id === hit.dataset.item) ?? null;
    }
    return null;
  }

  function doubleClick(event: MouseEvent) {
    if (event.timeStamp - lastTouchAt < 600) return;
    const item = itemUnder(event.clientX, event.clientY);
    if (item) h.openItem(item.id);
  }

  function focusItem(id: string) {
    if (pointerFocus || h.selected.includes(id)) return;
    h.selected = [id];
  }

  return { down, move, up, doubleClick, focusItem };
}
