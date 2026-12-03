import { isLine } from "./item-view";
import { newItemId, nextZ, type Box, type CanvasOp, type ItemPatch, type WhiteboardItem } from "./whiteboard";

export type Plan = { ops: CanvasOp[]; undo: CanvasOp[] };

export function newItem(
  kind: WhiteboardItem["kind"],
  box: Box,
  items: WhiteboardItem[],
  extra: Partial<WhiteboardItem> = {},
): WhiteboardItem {
  return {
    id: newItemId(),
    kind,
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    z: nextZ(items),
    text: "",
    color: null,
    fill: null,
    rotation: 0,
    shape: null,
    src: null,
    taskId: null,
    ...extra,
  };
}

export function snapshotCreate(item: WhiteboardItem): CanvasOp {
  return { type: "create", item: { ...item } };
}

export function createPlan(item: WhiteboardItem): Plan {
  return { ops: [{ type: "create", item }], undo: [{ type: "delete", id: item.id }] };
}

export function deletePlan(doomed: WhiteboardItem[]): Plan {
  return {
    ops: doomed.map((item) => ({ type: "delete", id: item.id }) as CanvasOp),
    undo: doomed.map(snapshotCreate),
  };
}

export function duplicatePlan(selected: WhiteboardItem[], items: WhiteboardItem[]): { copies: WhiteboardItem[]; plan: Plan } {
  const copies = selected.map((item, index) => ({
    ...item,
    id: newItemId(),
    x: item.x + 24,
    y: item.y + 24,
    z: nextZ(items) + index,
  }));
  return {
    copies,
    plan: {
      ops: copies.map((copy) => ({ type: "create", item: copy }) as CanvasOp),
      undo: copies.map((copy) => ({ type: "delete", id: copy.id }) as CanvasOp),
    },
  };
}

export function recolourPlan(targets: WhiteboardItem[], field: "color" | "fill", value: string | null): Plan {
  return {
    ops: targets.map((item) => ({ type: "update", id: item.id, patch: { [field]: value } as ItemPatch }) as CanvasOp),
    undo: targets.map((item) => ({ type: "update", id: item.id, patch: { [field]: item[field] } as ItemPatch }) as CanvasOp),
  };
}

export function describePlan(item: WhiteboardItem, text: string): Plan | null {
  const alt = text.trim() || null;
  if ((item.alt ?? null) === alt) return null;
  return {
    ops: [{ type: "update", id: item.id, patch: { alt } as ItemPatch } as CanvasOp],
    undo: [{ type: "update", id: item.id, patch: { alt: item.alt ?? null } as ItemPatch } as CanvasOp],
  };
}

export function frontPlan(targets: WhiteboardItem[], items: WhiteboardItem[]): Plan {
  let z = nextZ(items);
  return {
    ops: targets.map((item) => ({ type: "update", id: item.id, patch: { z: z++ } }) as CanvasOp),
    undo: targets.map((item) => ({ type: "update", id: item.id, patch: { z: item.z } }) as CanvasOp),
  };
}

export function canFormat(item: WhiteboardItem): boolean {
  return item.kind === "sticky" || item.kind === "text" || (item.kind === "shape" && !isLine(item));
}
