// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CanvasItem from "./CanvasItem.svelte";
import type { WhiteboardItem } from "../../lib/canvas/whiteboard";

afterEach(cleanup);

const note: WhiteboardItem = {
  id: "n1",
  kind: "sticky",
  x: 10,
  y: 20,
  w: 120,
  h: 90,
  z: 1,
  text: "<div>Ship it</div>",
  color: "#fff1a8",
  fill: null,
  rotation: 0,
  shape: null,
  src: null,
  taskId: null,
};

describe("CanvasItem", () => {
  it("shows the note text, its label, and the resize handle only when handles are on", () => {
    const { getByRole, container, rerender } = render(CanvasItem, {
      props: { item: note, label: "Sticky note: Ship it", selected: true, handles: false },
    });
    expect(getByRole("button", { name: "Sticky note: Ship it" }).textContent).toContain("Ship it");
    expect(container.querySelector('[data-handle="se"]')).toBeNull();
    rerender({ item: note, label: "Sticky note: Ship it", selected: true, handles: true });
    expect(container.querySelector('[data-handle="se"]')).not.toBeNull();
  });

  it("hands its editor to the page while it is being edited, and takes it back when it closes", () => {
    const onEditorMount = vi.fn();
    const onEditorUnmount = vi.fn();
    const { container, unmount } = render(CanvasItem, { props: { item: note, label: "", editing: true, onEditorMount, onEditorUnmount } });
    const editor = container.querySelector('[data-editing="n1"]') as HTMLElement;
    expect(onEditorMount).toHaveBeenCalledWith(editor);
    unmount();
    expect(onEditorUnmount).toHaveBeenCalledWith(editor);
  });

  it("draws the shape being drawn as a preview, without an item id", () => {
    const { container } = render(CanvasItem, { props: { preview: { shape: "ellipse", box: { x: 0, y: 0, w: 50, h: 40 } } } });
    const shape = container.querySelector(".wb-preview") as HTMLElement;
    expect(shape.classList.contains("wb-ellipse")).toBe(true);
    expect(shape.getAttribute("data-item")).toBeNull();
  });

  it("renders a shape with its fill and exposes rotation and resize handles when selected", () => {
    const shape: WhiteboardItem = {
      ...note,
      id: "s1",
      kind: "shape",
      shape: "rect",
      text: "Release plan",
      color: "#000000",
      fill: "#ffffff",
    };
    const { getByRole, container } = render(CanvasItem, {
      props: { item: shape, label: "Rectangle: Release plan", selected: true, handles: true, fresh: true },
    });
    expect(getByRole("button", { name: "Rectangle: Release plan" }).classList.contains("wb-rect")).toBe(true);
    expect(container.querySelector('[data-handle="rotate"]')).not.toBeNull();
    expect(container.querySelector('[data-handle="se"]')).not.toBeNull();
    expect(container.querySelector(".wb-text")?.textContent).toContain("Release plan");
  });

  it("renders an image alt value but does not add note handles to an image", () => {
    const image: WhiteboardItem = {
      ...note,
      id: "i1",
      kind: "image",
      text: "",
      src: "data:image/png;base64,AA==",
      alt: "Whiteboard sketch",
      shape: null,
      taskId: null,
    };
    const { getByRole, container } = render(CanvasItem, { props: { item: image, label: "Image: Whiteboard sketch", handles: true } });
    expect(getByRole("img", { name: "Whiteboard sketch" })).toBeTruthy();
    expect(container.querySelector('[data-handle="rotate"]')).not.toBeNull();
    expect(container.querySelector('[data-handle="se"]')).toBeNull();
  });

  it("describes task cards from their task reference or explains when the task was removed", () => {
    const card: WhiteboardItem = { ...note, id: "c1", kind: "task", text: "", taskId: "t1", shape: null };
    const task = { id: "t1", title: "Ship the release", status: "ready", blocker: "Waiting on review", color: "blue" };
    const { getByRole, getByText, rerender } = render(CanvasItem, {
      props: { item: card, label: "Task: Ship the release", task, handles: true },
    });
    expect(getByText("Ship the release")).toBeTruthy();
    expect(getByText("Blocked")).toBeTruthy();
    expect(getByRole("button", { name: "Task: Ship the release" }).getAttribute("style")).toContain("border: 2px solid");
    rerender({ item: card, label: "Task removed", task: undefined });
    expect(getByRole("button", { name: "Task removed" })).toBeTruthy();
    expect(getByText("This task was deleted")).toBeTruthy();
  });

  it("draws negative-size arrows with both endpoint handles", () => {
    const arrow: WhiteboardItem = { ...note, id: "a1", kind: "shape", shape: "arrow", w: -80, h: -40, text: "", taskId: null };
    const { getByRole, container } = render(CanvasItem, {
      props: { item: arrow, label: "Arrow", selected: true, handles: true, dark: true },
    });
    expect(getByRole("button", { name: "Arrow" })).toBeTruthy();
    expect(container.querySelector("marker")).not.toBeNull();
    expect(container.querySelectorAll("[data-handle]")).toHaveLength(2);
  });
});
