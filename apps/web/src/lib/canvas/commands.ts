import type { CanvasHost } from "./canvas-host";
import { afterRedo, afterUndo, nextRedo, nextUndo, recordStep } from "./history";
import { createPlan, deletePlan, describePlan, duplicatePlan, frontPlan, recolourPlan } from "./operations";
import type { CanvasOp, WhiteboardItem } from "./whiteboard";

export function createCommands(h: CanvasHost, save: (ops: CanvasOp[]) => Promise<boolean>) {
  async function run(ops: CanvasOp[]) {
    h.setNotice("");

    const ok = await save(ops).catch(() => false);
    h.overrides = {};
    h.optimistic = [];
    return ok;
  }

  async function commit(ops: CanvasOp[], undo: CanvasOp[]) {
    if (!ops.length) return;
    const ok = await run(ops);
    if (!ok) return;
    h.undoHistory = recordStep(h.undoHistory, { undo, redo: ops });
  }

  async function undo() {
    await h.settleNudge();
    const step = nextUndo(h.undoHistory);
    if (!step) return;
    h.selected = [];
    if (!(await run(step.undo))) return;
    h.undoHistory = afterUndo(h.undoHistory);
  }

  async function redo() {
    await h.settleNudge();
    const step = nextRedo(h.undoHistory);
    if (!step) return;
    if (!(await run(step.redo))) return;
    h.undoHistory = afterRedo(h.undoHistory);
  }

  async function create(item: WhiteboardItem) {
    h.markFresh(item.id);
    h.optimistic = [...h.optimistic, item];
    h.selected = [item.id];
    const plan = createPlan(item);
    await commit(plan.ops, plan.undo);
  }

  async function deleteSelected() {
    await h.settleNudge();
    if (!h.selected.length) return;
    const doomed = h.displayItems.filter((item) => h.selected.includes(item.id));
    h.selected = [];
    h.editingId = null;
    const plan = deletePlan(doomed);
    await commit(plan.ops, plan.undo);
  }

  async function duplicateSelected() {
    await h.settleNudge();
    if (!h.selectedItems.length) return;
    const { copies, plan } = duplicatePlan(h.selectedItems, h.displayItems);
    h.optimistic = [...h.optimistic, ...copies];
    h.selected = copies.map((copy) => copy.id);
    await commit(plan.ops, plan.undo);
  }

  async function describeImage(item: WhiteboardItem, text: string) {
    const plan = describePlan(item, text);
    if (plan) await commit(plan.ops, plan.undo);
  }

  async function recolour(targets: WhiteboardItem[], field: "color" | "fill", value: string | null) {
    if (!targets.length) return;
    const plan = recolourPlan(targets, field, value);
    await commit(plan.ops, plan.undo);
  }

  async function bringToFront() {
    const targets = h.selectedItems;
    if (!targets.length) return;
    const plan = frontPlan(targets, h.displayItems);
    await commit(plan.ops, plan.undo);
  }

  return { commit, undo, redo, create, deleteSelected, duplicateSelected, describeImage, recolour, bringToFront };
}
