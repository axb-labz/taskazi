// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { trapFocus } from "./focus-trap";

let host: HTMLElement | null = null;
afterEach(() => {
  host?.remove();
  host = null;
  vi.useRealTimers();
});

function setUp() {
  const outside = document.createElement("button");
  outside.textContent = "Page button";
  document.body.append(outside);
  const dialog = document.createElement("div");
  dialog.setAttribute("aria-modal", "true");
  dialog.innerHTML = "<input data-autofocus /><button>Second</button><button>Last</button>";
  document.body.append(dialog);
  host = dialog;
  outside.focus();
  return {
    outside,
    dialog,
    first: dialog.querySelector("input") as HTMLInputElement,
    last: dialog.querySelectorAll("button")[1] as HTMLButtonElement,
  };
}

describe("trapFocus", () => {
  it("moves focus to the field marked for autofocus, and makes the page behind inert", () => {
    vi.useFakeTimers();
    const { outside, dialog, first } = setUp();
    const action = trapFocus(dialog);
    vi.runAllTimers();
    expect(document.activeElement).toBe(first);
    expect(outside.closest("body")?.querySelector("button")?.inert).toBe(true);
    action.destroy();
    expect(outside.inert).toBe(false);
  });

  it("keeps Tab inside the dialog, wrapping at both ends", () => {
    vi.useFakeTimers();
    const { dialog, first, last } = setUp();
    const action = trapFocus(dialog);
    vi.runAllTimers();
    last.focus();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(first);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(last);
    action.destroy();
  });

  it("gives focus back to what opened the dialog when it closes", () => {
    vi.useFakeTimers();
    const { outside, dialog } = setUp();
    const action = trapFocus(dialog);
    vi.runAllTimers();
    action.destroy();
    expect(document.activeElement).toBe(outside);
  });

  it("keeps Tab from leaving a dialog that has no controls to move between", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("aria-modal", "true");
    dialog.textContent = "Just text";
    document.body.append(dialog);
    host = dialog;
    const trap = trapFocus(dialog);
    const tab = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
    document.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    trap.destroy();
  });
});
