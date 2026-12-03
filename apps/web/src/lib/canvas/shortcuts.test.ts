import { describe, expect, it } from "vitest";
import { keyAction, type KeyInput, type KeyTarget } from "./shortcuts";

const plain: KeyTarget = { modal: false, field: false, pressable: false, control: false, arrowsOwned: false };
const key = (k: string, extra: Partial<KeyInput> = {}): KeyInput => ({
  key: k,
  code: "",
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...extra,
});
const nothing = { hasSelection: false, hasSingle: false };
const selected = { hasSelection: true, hasSingle: true };

describe("keyAction", () => {
  it("leaves keys alone inside an open dialog", () => {
    expect(keyAction(key("Delete"), { ...plain, modal: true }, selected)).toEqual({ type: "none", prevent: false });
  });

  it("only handles Escape inside a text field", () => {
    expect(keyAction(key("Escape"), { ...plain, field: true }, selected)).toEqual({ type: "escapeField", prevent: false });
    expect(keyAction(key("k"), { ...plain, field: true }, nothing)).toEqual({ type: "none", prevent: false });
  });

  it("pans with Space unless the focus is on a button or an item", () => {
    expect(keyAction(key(" ", { code: "Space" }), plain, nothing)).toEqual({ type: "space", prevent: true });
    expect(keyAction(key(" ", { code: "Space" }), { ...plain, pressable: true }, nothing)).toEqual({ type: "none", prevent: false });
  });

  it("opens the selected item with Enter, but not from a control", () => {
    expect(keyAction(key("Enter"), plain, selected)).toEqual({ type: "open", prevent: true });
    expect(keyAction(key("Enter"), { ...plain, control: true }, selected)).toEqual({ type: "none", prevent: false });
  });

  it("maps Ctrl or Cmd with Z, Y, A and D to undo, redo, select all and duplicate", () => {
    expect(keyAction(key("z", { ctrlKey: true }), plain, nothing).type).toBe("undo");
    expect(keyAction(key("Z", { ctrlKey: true, shiftKey: true }), plain, nothing).type).toBe("redo");
    expect(keyAction(key("y", { metaKey: true }), plain, nothing).type).toBe("redo");
    expect(keyAction(key("a", { ctrlKey: true }), plain, nothing).type).toBe("selectAll");
    expect(keyAction(key("d", { ctrlKey: true }), plain, selected).type).toBe("duplicate");
  });

  it("deletes the selection only when something is selected", () => {
    expect(keyAction(key("Delete"), plain, selected)).toEqual({ type: "delete", prevent: true });
    expect(keyAction(key("Backspace"), plain, nothing)).toEqual({ type: "none", prevent: false });
  });

  it("picks tools from single letters, but not with Ctrl", () => {
    expect(keyAction(key("T"), plain, nothing)).toEqual({ type: "tool", tool: "text", prevent: false });
    expect(keyAction(key("t", { ctrlKey: true }), plain, nothing)).toEqual({ type: "none", prevent: false });
  });

  it("moves the selection with the arrows, by 10 with Shift", () => {
    expect(keyAction(key("ArrowRight"), plain, selected)).toEqual({ type: "nudge", mode: "move", dx: 1, dy: 0, prevent: true });
    expect(keyAction(key("ArrowUp", { shiftKey: true }), plain, selected)).toEqual({
      type: "nudge",
      mode: "move",
      dx: 0,
      dy: -10,
      prevent: true,
    });
  });

  it("resizes with Ctrl+Shift and arrows, one pixel at a time, only when something is selected", () => {
    expect(keyAction(key("ArrowDown", { ctrlKey: true, shiftKey: true }), plain, selected)).toEqual({
      type: "nudge",
      mode: "resize",
      dx: 0,
      dy: 1,
      prevent: true,
    });
    expect(keyAction(key("ArrowDown", { metaKey: true, shiftKey: true }), plain, selected)).toEqual({
      type: "nudge",
      mode: "resize",
      dx: 0,
      dy: 1,
      prevent: true,
    });
    expect(keyAction(key("ArrowDown", { ctrlKey: true, shiftKey: true }), plain, nothing)).toEqual({ type: "none", prevent: false });
  });

  it("never takes Alt with arrows, which the browser uses for back and forward", () => {
    expect(keyAction(key("ArrowLeft", { altKey: true }), plain, selected)).toEqual({ type: "none", prevent: false });
    expect(keyAction(key("ArrowRight", { altKey: true }), plain, nothing)).toEqual({ type: "none", prevent: false });
    expect(keyAction(key("ArrowRight", { altKey: true, ctrlKey: true, shiftKey: true }), plain, selected)).toEqual({
      type: "none",
      prevent: false,
    });
  });

  it("pans the view with the arrows when nothing is selected", () => {
    expect(keyAction(key("ArrowLeft"), plain, nothing)).toEqual({ type: "pan", dx: 60, dy: 0, prevent: true });
    expect(keyAction(key("ArrowDown", { shiftKey: true }), plain, nothing)).toEqual({ type: "pan", dx: 0, dy: -240, prevent: true });
  });

  it("leaves arrows to a toolbar or dialog", () => {
    expect(keyAction(key("ArrowRight"), { ...plain, arrowsOwned: true }, selected)).toEqual({ type: "none", prevent: false });
  });
});
