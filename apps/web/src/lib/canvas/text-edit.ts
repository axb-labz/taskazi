import { plainTextOf, sanitizeRichText } from "../../../../../packages/domain/src/rich-text";
import type { CanvasHost } from "./canvas-host";
import { snapshotCreate } from "./operations";
import type { CanvasOp, WhiteboardItem } from "./whiteboard";

export function createTextEditing(
  h: CanvasHost,
  options: { onOpenTask: (taskId: string) => void; commit: (ops: CanvasOp[], undo: CanvasOp[]) => Promise<void> },
) {
  function finishEditing(refocus = false) {
    if (!h.editingId) return;
    const id = h.editingId;
    const item = h.displayItems.find((entry) => entry.id === id);
    const text = sanitizeRichText(h.editEl?.innerHTML ?? item?.text ?? "");
    h.editingId = null;
    h.editEl = null;
    if (refocus) setTimeout(() => document.querySelector<HTMLElement>(`[data-item="${id}"]`)?.focus(), 0);
    if (!item) return;

    if ((item.kind === "text" || item.kind === "sticky") && !plainTextOf(text).trim()) {
      h.selected = h.selected.filter((entry) => entry !== id);
      void options.commit([{ type: "delete", id }], [snapshotCreate(item)]);
      return;
    }
    if (text !== item.text)
      void options.commit([{ type: "update", id, patch: { text } }], [{ type: "update", id, patch: { text: item.text } }]);
  }

  function startEditing(item: WhiteboardItem) {
    if (item.kind === "image" || item.kind === "task") return;
    h.selected = [item.id];
    h.editingId = item.id;
  }

  function openItem(id: string) {
    const item = h.displayItems.find((entry) => entry.id === id);
    if (!item) return;
    if (item.kind === "task" && item.taskId) options.onOpenTask(item.taskId);
    else startEditing(item);
  }

  return { finishEditing, startEditing, openItem };
}
