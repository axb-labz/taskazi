import type { CanvasHost } from "./canvas-host";
import { keyAction, type KeyTarget } from "./shortcuts";
import type { NudgeMode } from "./nudge";

export function targetOf(target: HTMLElement): KeyTarget {
  return {
    modal: !!target.closest?.('[aria-modal="true"]'),
    field: target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName),
    pressable: !!target.closest?.("button, [role='toolbar'], [role='button']"),
    control: !!target.closest?.("button, [role='toolbar'], [role='dialog'], input, textarea, select"),
    arrowsOwned: !!target.closest?.("button, [role='toolbar'], [role='dialog']"),
  };
}

export function createKeyController(h: CanvasHost, nudge: { adjust(dx: number, dy: number, mode: NudgeMode): void }) {
  function down(event: KeyboardEvent) {
    const action = keyAction(event, targetOf(event.target as HTMLElement), {
      hasSelection: h.selectedItems.length > 0,
      hasSingle: !!h.single,
    });
    if (action.prevent) event.preventDefault();
    switch (action.type) {
      case "none":
        return;
      case "escapeField":
        if (h.editingId) h.finishEditing(true);
        h.taskPicker = null;
        return;
      case "space":
        h.spaceDown = true;
        return;
      case "open":
        if (h.single) h.openItem(h.single.id);
        return;
      case "undo":
        h.undo();
        return;
      case "redo":
        h.redo();
        return;
      case "selectAll":
        h.selected = h.displayItems.map((item) => item.id);
        return;
      case "duplicate":
        h.duplicateSelected();
        return;
      case "delete":
        h.deleteSelected();
        return;
      case "escape":
        h.selected = [];
        h.tool = "select";
        h.taskPicker = null;
        return;
      case "tool":
        h.tool = action.tool;
        return;
      case "nudge":
        nudge.adjust(action.dx, action.dy, action.mode);
        return;
      case "pan":
        h.view = { ...h.view, x: h.view.x + action.dx, y: h.view.y + action.dy };
        return;
    }
  }

  function up(event: KeyboardEvent) {
    if (event.code === "Space") h.spaceDown = false;
  }

  function blur() {
    h.spaceDown = false;
  }

  return { down, up, blur };
}
