// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import type { CanvasHost } from "./canvas-host";
import { createKeyController, targetOf } from "./key-controller";

function keyOn(element: HTMLElement, init: KeyboardEventInit) {
  const event = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init });
  element.dispatchEvent(event);
  return event;
}

function fakeHost(overrides: Partial<Record<string, unknown>> = {}) {
  const host = {
    selected: ["a"],
    selectedItems: [{ id: "a" }],
    single: { id: "a" },
    displayItems: [{ id: "a" }, { id: "b" }],
    tool: "select",
    taskPicker: null,
    editingId: null,
    spaceDown: false,
    view: { x: 0, y: 0, scale: 1 },
    finishEditing: vi.fn(),
    openItem: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    duplicateSelected: vi.fn(),
    deleteSelected: vi.fn(),
    ...overrides,
  };
  return host;
}

describe("whiteboard keyboard", () => {
  it("reads a text field, a button and a dialog as different places for a key", () => {
    const field = document.createElement("input");
    const button = document.createElement("button");
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    dialog.appendChild(button.cloneNode());
    document.body.append(field, button, dialog);
    expect(targetOf(field)).toMatchObject({ field: true, control: true });
    expect(targetOf(button)).toMatchObject({ pressable: true, arrowsOwned: true });
    expect(targetOf(dialog.firstElementChild as HTMLElement)).toMatchObject({ modal: true });
    field.remove();
    button.remove();
    dialog.remove();
  });

  it("hands an arrow key with a selection to the nudger as a move", () => {
    const host = fakeHost();
    const adjust = vi.fn();
    const controller = createKeyController(host as unknown as CanvasHost, { adjust });
    const canvas = document.createElement("div");
    const event = keyOn(canvas, { key: "ArrowRight" });
    controller.down(event);
    expect(adjust).toHaveBeenCalledWith(1, 0, "move");
    expect(event.defaultPrevented).toBe(true);
  });

  it("leaves arrow keys typed into a text field to the field", () => {
    const host = fakeHost();
    const adjust = vi.fn();
    const controller = createKeyController(host as unknown as CanvasHost, { adjust });
    const field = document.createElement("input");
    document.body.appendChild(field);
    controller.down(keyOn(field, { key: "ArrowRight" }));
    expect(adjust).not.toHaveBeenCalled();
    field.remove();
  });

  it("clears the selection and returns to the select tool on Escape", () => {
    const host = fakeHost({ tool: "rect", taskPicker: { x: 1 } });
    const controller = createKeyController(host as unknown as CanvasHost, { adjust: vi.fn() });
    controller.down(keyOn(document.createElement("div"), { key: "Escape" }));
    expect(host.selected).toEqual([]);
    expect(host.tool).toBe("select");
    expect(host.taskPicker).toBeNull();
  });

  it("holds the pan mode from Space until it is released, and clears it when the window loses focus", () => {
    const host = fakeHost();
    const controller = createKeyController(host as unknown as CanvasHost, { adjust: vi.fn() });
    controller.down(keyOn(document.createElement("div"), { key: " ", code: "Space" }));
    expect(host.spaceDown).toBe(true);
    controller.blur();
    expect(host.spaceDown).toBe(false);
  });
});
