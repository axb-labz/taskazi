import { describe, expect, it } from "vitest";
import {
  canFormat,
  createPlan,
  deletePlan,
  describePlan,
  duplicatePlan,
  frontPlan,
  newItem,
  recolourPlan,
  snapshotCreate,
} from "./operations";
import type { WhiteboardItem } from "./whiteboard";

const note = (id: string, extra: Partial<WhiteboardItem> = {}): WhiteboardItem => ({
  id,
  kind: "sticky",
  x: 10,
  y: 20,
  w: 100,
  h: 80,
  z: 3,
  text: "Plan",
  color: "#fff1a8",
  fill: null,
  rotation: 0,
  shape: null,
  src: null,
  taskId: null,
  alt: null,
  ...extra,
});

describe("canvas operations", () => {
  it("places a new item above everything on the board", () => {
    const item = newItem("text", { x: 1, y: 2, w: 3, h: 4 }, [note("a"), note("b", { z: 7 })], { text: "Hi" });
    expect(item).toMatchObject({ kind: "text", x: 1, y: 2, w: 3, h: 4, z: 8, text: "Hi", color: null });
  });

  it("creates an item and undoes it by deleting it", () => {
    const item = note("new");
    expect(createPlan(item)).toEqual({ ops: [{ type: "create", item }], undo: [{ type: "delete", id: "new" }] });
  });

  it("deletes items and undoes it by putting each back as it was", () => {
    const doomed = [note("a"), note("b", { x: 5 })];
    const plan = deletePlan(doomed);
    expect(plan.ops).toEqual([
      { type: "delete", id: "a" },
      { type: "delete", id: "b" },
    ]);
    expect(plan.undo).toEqual(doomed.map(snapshotCreate));
  });

  it("copies items offset and stacked above the board", () => {
    const original = note("a", { x: 10, y: 20, z: 2 });
    const { copies, plan } = duplicatePlan([original], [original]);
    expect(copies).toHaveLength(1);
    expect(copies[0]).toMatchObject({ x: 34, y: 44, z: 3 });
    expect(copies[0].id).not.toBe("a");
    expect(plan.ops).toEqual([{ type: "create", item: copies[0] }]);
    expect(plan.undo).toEqual([{ type: "delete", id: copies[0].id }]);
  });

  it("recolours targets, and undoes it with each target's old colour", () => {
    const plan = recolourPlan([note("a", { color: "#d9ecff" })], "color", "#ffe0d6");
    expect(plan.ops).toEqual([{ type: "update", id: "a", patch: { color: "#ffe0d6" } }]);
    expect(plan.undo).toEqual([{ type: "update", id: "a", patch: { color: "#d9ecff" } }]);
  });

  it("sets an image's description, and does nothing when it is unchanged", () => {
    const image = note("img", { kind: "image", alt: null });
    expect(describePlan(image, "  A chart of sales  ")?.ops).toEqual([{ type: "update", id: "img", patch: { alt: "A chart of sales" } }]);
    expect(describePlan(image, "   ")).toBeNull();
    expect(describePlan(note("img2", { kind: "image", alt: "Same" }), "Same")).toBeNull();
  });

  it("brings targets to the front in the order given", () => {
    const plan = frontPlan([note("a", { z: 1 }), note("b", { z: 2 })], [note("c", { z: 9 })]);
    expect(plan.ops).toEqual([
      { type: "update", id: "a", patch: { z: 10 } },
      { type: "update", id: "b", patch: { z: 11 } },
    ]);
    expect(plan.undo).toEqual([
      { type: "update", id: "a", patch: { z: 1 } },
      { type: "update", id: "b", patch: { z: 2 } },
    ]);
  });

  it("formats text and plain shapes, but not lines", () => {
    expect(canFormat(note("a"))).toBe(true);
    expect(canFormat(note("b", { kind: "shape", shape: "rect" }))).toBe(true);
    expect(canFormat(note("c", { kind: "shape", shape: "line" }))).toBe(false);
    expect(canFormat(note("d", { kind: "image" }))).toBe(false);
  });
});
