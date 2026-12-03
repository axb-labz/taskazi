// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CanvasPage from "./CanvasPage.svelte";
import type { WhiteboardItem } from "../lib/canvas/whiteboard";

beforeEach(() => {
  Element.prototype.setPointerCapture = () => {};
  Element.prototype.releasePointerCapture = () => {};
  Element.prototype.hasPointerCapture = () => false;
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "execCommand");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function note(id: string, x: number, y: number): WhiteboardItem {
  return {
    id,
    kind: "sticky",
    x,
    y,
    w: 100,
    h: 80,
    z: 1,
    text: id,
    color: "#fff1a8",
    fill: null,
    rotation: 0,
    shape: null,
    src: null,
    taskId: null,
  };
}

function pointer(
  element: Element,
  type: "pointerdown" | "pointermove" | "pointerup",
  x: number,
  y: number,
  extra: Record<string, unknown> = {},
) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: Number(extra.button ?? 0),
    buttons: type === "pointerup" ? 0 : 1,
  });
  const fields = { pointerId: 1, pointerType: "mouse", isPrimary: true, ...extra };
  for (const [key, value] of Object.entries(fields)) Object.defineProperty(event, key, { value });
  element.dispatchEvent(event);
  return event;
}

function stubImageBrowser() {
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width: 40, height: 30, close: vi.fn() })),
  );
  const createElement = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    if (tag !== "canvas") return createElement(tag);
    return {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: vi.fn() }),
      toDataURL: (type: string) => `data:${type};base64,AAAA`,
    } as unknown as HTMLCanvasElement;
  }) as typeof document.createElement);
}

function setup(items: WhiteboardItem[]) {
  const onBatch = vi.fn().mockResolvedValue(true);
  const utils = render(CanvasPage, { props: { items, tasks: [], onBatch } });
  const stage = utils.container.querySelector(".wb-stage") as HTMLElement;
  return { ...utils, onBatch, stage };
}

describe("CanvasPage gestures", () => {
  it("drags a selected item and saves the new position once", async () => {
    const { container, onBatch, stage } = setup([note("a", 100, 100)]);
    const item = container.querySelector('[data-item="a"]') as HTMLElement;
    pointer(item, "pointerdown", 120, 120);
    pointer(stage, "pointermove", 150, 140);
    pointer(stage, "pointerup", 150, 140);
    await waitFor(() => expect(onBatch).toHaveBeenCalled());
    expect(onBatch.mock.calls[0][0]).toEqual([{ type: "update", id: "a", patch: { x: 130, y: 120 } }]);
    expect(stage).toBeTruthy();
  });

  it("selects several items with a marquee and deletes them together", async () => {
    const { container, onBatch, stage } = setup([note("a", 100, 100), note("b", 260, 100), note("c", 600, 500)]);
    pointer(stage, "pointerdown", 60, 60);
    pointer(stage, "pointermove", 420, 260);
    pointer(stage, "pointerup", 420, 260);

    await tick();
    await fireEvent.keyDown(document.body, { key: "Delete" });
    await waitFor(() => expect(onBatch).toHaveBeenCalled());
    const deleted = onBatch.mock.calls[0][0].map((op: { type: string; id: string }) => `${op.type}:${op.id}`).sort();
    expect(deleted).toEqual(["delete:a", "delete:b"]);
    expect(container.querySelector('[data-item="c"]')).toBeTruthy();
  });

  it("nudges the selection with the arrow keys", async () => {
    const { container, onBatch } = setup([note("a", 100, 100)]);
    pointer(container.querySelector('[data-item="a"]') as HTMLElement, "pointerdown", 120, 120);
    await tick();
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerup", 120, 120);
    await tick();
    expect(onBatch).not.toHaveBeenCalled();
    await fireEvent.keyDown(document.body, { key: "ArrowRight" });
    await waitFor(() => expect(onBatch).toHaveBeenCalled(), { timeout: 2000 });
    expect(onBatch.mock.calls[0][0]).toContainEqual(expect.objectContaining({ type: "update", id: "a" }));
  });

  it("creates a note where a sticky-note click lands", async () => {
    const { container, onBatch, stage } = setup([]);
    await fireEvent.click(container.querySelector('button[aria-label="Sticky note"]') as HTMLElement);
    pointer(stage, "pointerdown", 300, 200);
    pointer(stage, "pointerup", 300, 200);
    await waitFor(() => expect(onBatch).toHaveBeenCalled());
    const [ops] = onBatch.mock.calls[0];
    expect(ops[0]).toMatchObject({ type: "create", item: { kind: "sticky", x: 300, y: 200 } });
  });

  it("pans the view when Space is held while dragging empty space", async () => {
    const { container, stage } = setup([]);
    await fireEvent.keyDown(document.body, { key: " ", code: "Space" });
    pointer(stage, "pointerdown", 100, 100);
    pointer(stage, "pointermove", 140, 125);
    pointer(stage, "pointerup", 140, 125);
    await fireEvent.keyUp(document.body, { key: " " });
    expect(container.querySelector(".wb-world")?.getAttribute("style")).toContain("translate(40px,25px)");
  });

  it("undoes the last move with Ctrl+Z", async () => {
    const { container, onBatch, stage } = setup([note("a", 100, 100)]);
    pointer(container.querySelector('[data-item="a"]') as HTMLElement, "pointerdown", 120, 120);
    pointer(stage, "pointermove", 150, 140);
    pointer(stage, "pointerup", 150, 140);
    await waitFor(() => expect(onBatch).toHaveBeenCalledTimes(1));

    await new Promise((resolve) => setTimeout(resolve, 0));
    await fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    await waitFor(() => expect(onBatch).toHaveBeenCalledTimes(2));
    expect(onBatch.mock.calls[1][0]).toEqual([{ type: "update", id: "a", patch: { x: 100, y: 100 } }]);
  });

  it("draws a rectangle from a drag with the rectangle tool", async () => {
    const { container, onBatch, stage } = setup([]);
    await fireEvent.click(container.querySelector('button[aria-label="Rectangle"]') as HTMLElement);
    pointer(stage, "pointerdown", 100, 100);
    pointer(stage, "pointermove", 220, 180);
    pointer(stage, "pointerup", 220, 180);
    await waitFor(() => expect(onBatch).toHaveBeenCalled());
    expect(onBatch.mock.calls[0][0]).toEqual([
      expect.objectContaining({
        type: "create",
        item: expect.objectContaining({ kind: "shape", shape: "rect", x: 100, y: 100, w: 120, h: 80 }),
      }),
    ]);
  });

  it("drops a selection whose item is gone, so the arrow keys pan the view again", async () => {
    const { container, queryByRole, rerender, onBatch } = setup([note("a", 100, 100)]);
    pointer(container.querySelector('[data-item="a"]') as HTMLElement, "pointerdown", 120, 120);
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerup", 120, 120);
    await tick();
    expect(queryByRole("toolbar", { name: "Selection" })).not.toBeNull();
    await rerender({ items: [], tasks: [], onBatch });
    await tick();
    expect(queryByRole("toolbar", { name: "Selection" })).toBeNull();
  });

  it("removes a note whose save throws, rather than leaving it on the page", async () => {
    const onBatch = vi.fn().mockRejectedValue(new Error("network down"));
    const { container } = render(CanvasPage, { props: { items: [], tasks: [], onBatch } });
    const stage = container.querySelector(".wb-stage") as HTMLElement;
    await fireEvent.click(container.querySelector('button[aria-label="Sticky note"]') as HTMLElement);
    pointer(stage, "pointerdown", 300, 200);
    pointer(stage, "pointerup", 300, 200);
    await waitFor(() => expect(onBatch).toHaveBeenCalled());
    await waitFor(() => expect(container.querySelectorAll("[data-item]").length).toBe(0));
  });
});

describe("CanvasPage controls", () => {
  it("opens the task picker and places the selected task card", async () => {
    const onBatch = vi.fn().mockResolvedValue(true);
    const tasks = [{ id: "t1", title: "Prepare release", status: "ready" }];
    const { container, getByRole, findByRole } = render(CanvasPage, { props: { items: [], tasks, onBatch } });
    const stage = container.querySelector(".wb-stage") as HTMLElement;
    await fireEvent.click(getByRole("button", { name: "Task card" }));
    pointer(stage, "pointerdown", 300, 200);
    pointer(stage, "pointerup", 300, 200);
    const picker = await findByRole("dialog", { name: "Choose a task" });
    await fireEvent.click(getByRole("button", { name: /Prepare release/ }));
    await waitFor(() => expect(onBatch).toHaveBeenCalled());
    expect(picker.isConnected).toBe(false);
    expect(onBatch.mock.calls[0][0]).toEqual([
      expect.objectContaining({ type: "create", item: expect.objectContaining({ kind: "task", taskId: "t1" }) }),
    ]);
  });

  it("opens the file picker for the image tool and returns to Select", async () => {
    const { container, getByRole } = setup([]);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const click = vi.spyOn(input, "click");
    await fireEvent.click(getByRole("button", { name: "Image" }));
    expect(click).toHaveBeenCalledTimes(1);
    await fireEvent.keyDown(window, { key: "i", code: "KeyI" });
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerdown", 300, 200);
    await tick();
    expect(click).toHaveBeenCalledTimes(2);
    expect(getByRole("button", { name: "Select" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("changes zoom and reports history-panel presses", async () => {
    const onHistoryToggle = vi.fn();
    const { container, getByRole } = render(CanvasPage, { props: { items: [], tasks: [], onBatch: vi.fn(), onHistoryToggle } });
    const zoom = () => container.querySelector(".wb-zoom-value")?.textContent;
    expect(zoom()).toBe("100%");
    await fireEvent.click(getByRole("button", { name: "Zoom in" }));
    expect(zoom()).not.toBe("100%");
    await fireEvent.click(getByRole("button", { name: "Zoom out" }));
    expect(zoom()).toBe("100%");
    await fireEvent.click(getByRole("button", { name: "Reset zoom to 100%" }));
    await fireEvent.click(getByRole("button", { name: "Fit all items" }));
    await fireEvent.click(getByRole("button", { name: "History" }));
    expect(onHistoryToggle).toHaveBeenCalledTimes(1);
  });

  it("formats a selected note after opening its editor", async () => {
    const execCommand = vi.fn();
    Object.defineProperty(document, "execCommand", { configurable: true, value: execCommand });
    const { container, getByRole } = setup([note("format", 100, 100)]);
    const item = container.querySelector('[data-item="format"]') as HTMLElement;
    pointer(item, "pointerdown", 120, 120);
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerup", 120, 120);
    await tick();
    await fireEvent.click(getByRole("button", { name: "Bold" }));
    await waitFor(() => expect(execCommand).toHaveBeenCalledWith("bold", false, undefined));
    expect(execCommand).toHaveBeenCalledWith("styleWithCSS", false, "false");
  });

  it("updates selected image description through its accessible control", async () => {
    const image: WhiteboardItem = {
      ...note("image", 100, 100),
      kind: "image",
      text: "",
      src: "data:image/png;base64,AA==",
      alt: "Before",
      taskId: null,
    };
    const { container, getByLabelText, onBatch } = setup([image]);
    pointer(container.querySelector('[data-item="image"]') as HTMLElement, "pointerdown", 120, 120);
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerup", 120, 120);
    await tick();
    await fireEvent.change(getByLabelText("Description"), { target: { value: "Release diagram" } });
    await waitFor(() =>
      expect(onBatch).toHaveBeenCalledWith([expect.objectContaining({ type: "update", id: "image", patch: { alt: "Release diagram" } })]),
    );
  });

  it("zooms from the wheel and ignores empty file drops, pastes and picker changes", async () => {
    const { container, getByRole } = setup([]);
    const stage = container.querySelector(".wb-stage") as HTMLElement;
    const zoom = () => getByRole("button", { name: /Reset zoom to/ }).textContent;
    expect(zoom()).toBe("100%");
    await fireEvent.wheel(stage, { deltaY: -100, ctrlKey: true, clientX: 100, clientY: 100 });
    expect(zoom()).not.toBe("100%");
    const fileDrag = { types: ["Files"], files: [] };
    const accepted = await fireEvent.dragOver(stage, { dataTransfer: fileDrag });
    expect(accepted).toBe(false);
    await fireEvent.drop(stage, { dataTransfer: fileDrag });
    await fireEvent.paste(window, { clipboardData: { files: [] } });
    await fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [] } });
    expect(container.querySelector(".wb-notice")).toBeNull();
  });

  it("recolours a selected shape, raises it, and deletes it from the selection bar", async () => {
    const shape = { ...note("shape", 100, 100), kind: "shape" as const, shape: "rect" as const, fill: "#ffffff" };
    const { container, getByRole, onBatch } = setup([shape]);
    pointer(container.querySelector('[data-item="shape"]') as HTMLElement, "pointerdown", 120, 120);
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerup", 120, 120);
    await tick();
    await fireEvent.click(getByRole("button", { name: "Fill #202820" }));
    await waitFor(() =>
      expect(onBatch).toHaveBeenCalledWith([expect.objectContaining({ type: "update", id: "shape", patch: { fill: expect.any(String) } })]),
    );
    await fireEvent.click(getByRole("button", { name: "Bring to front" }));
    await fireEvent.click(getByRole("button", { name: "Delete" }));
    expect(onBatch.mock.calls.some(([ops]) => ops.some((op: { type: string }) => op.type === "delete"))).toBe(true);
  });

  it("duplicates a selected sticky note", async () => {
    const { container, getByRole, onBatch } = setup([note("copy-me", 100, 100)]);
    pointer(container.querySelector('[data-item="copy-me"]') as HTMLElement, "pointerdown", 120, 120);
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerup", 120, 120);
    await tick();
    await fireEvent.click(getByRole("button", { name: "Duplicate" }));
    await waitFor(() =>
      expect(onBatch).toHaveBeenCalledWith([
        expect.objectContaining({ type: "create", item: expect.objectContaining({ x: 124, y: 124 }) }),
      ]),
    );
  });

  it("saves fill and outline choices for a selected rectangle", async () => {
    const shape = { ...note("shape", 100, 100), kind: "shape" as const, shape: "rect" as const, fill: "#ffffff" };
    const { container, getByRole, onBatch } = setup([shape]);
    pointer(container.querySelector('[data-item="shape"]') as HTMLElement, "pointerdown", 120, 120);
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerup", 120, 120);
    await tick();
    await fireEvent.click(getByRole("button", { name: "Fill: none" }));
    await waitFor(() =>
      expect(onBatch).toHaveBeenCalledWith([expect.objectContaining({ type: "update", id: "shape", patch: { fill: null } })]),
    );
    await fireEvent.click(getByRole("button", { name: "Outline: none" }));
    await waitFor(() =>
      expect(onBatch).toHaveBeenCalledWith([expect.objectContaining({ type: "update", id: "shape", patch: { color: null } })]),
    );
  });

  it("applies a sticky colour and brings a selected item to the front", async () => {
    const { container, getByRole, onBatch } = setup([note("a", 100, 100), note("b", 200, 100)]);
    pointer(container.querySelector('[data-item="a"]') as HTMLElement, "pointerdown", 120, 120);
    pointer(container.querySelector(".wb-stage") as HTMLElement, "pointerup", 120, 120);
    await tick();
    await fireEvent.click(getByRole("button", { name: "Colour #d9ecff" }));
    await waitFor(() =>
      expect(onBatch).toHaveBeenCalledWith([expect.objectContaining({ type: "update", id: "a", patch: { color: "#d9ecff" } })]),
    );
    await fireEvent.click(getByRole("button", { name: "Bring to front" }));
    await waitFor(() => expect(onBatch).toHaveBeenCalledWith([expect.objectContaining({ type: "update", id: "a", patch: { z: 2 } })]));
  });

  it("places image files dropped, chosen from the picker, or pasted onto the canvas", async () => {
    stubImageBrowser();
    const onBatch = vi.fn().mockResolvedValue(true);
    const { container, getByRole } = render(CanvasPage, { props: { items: [], tasks: [], onBatch } });
    const stage = container.querySelector(".wb-stage") as HTMLElement;
    const file = new File(["image"], "diagram.png", { type: "image/png" });
    const transfer = { types: ["Files"], files: [file] };

    await fireEvent.dragOver(stage, { dataTransfer: transfer });
    await fireEvent.drop(stage, { dataTransfer: transfer });
    await waitFor(() => expect(onBatch).toHaveBeenCalledTimes(1));
    expect(onBatch.mock.calls[0][0][0]).toMatchObject({ type: "create", item: { kind: "image", src: "data:image/png;base64,AAAA" } });

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    vi.spyOn(input, "click").mockImplementation(() => {});
    await fireEvent.click(getByRole("button", { name: "Image" }));
    await fireEvent.change(input, { target: { files: [file] } });
    await waitFor(() => expect(onBatch).toHaveBeenCalledTimes(2));

    const paste = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(paste, "clipboardData", { value: { files: [file] } });
    window.dispatchEvent(paste);
    await waitFor(() => expect(onBatch).toHaveBeenCalledTimes(3));
  });
});
