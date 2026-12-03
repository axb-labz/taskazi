// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CanvasStage from "./CanvasStage.svelte";
import type { WhiteboardItem } from "../../lib/canvas/whiteboard";

afterEach(cleanup);

const note: WhiteboardItem = {
  id: "n1",
  kind: "sticky",
  x: 10,
  y: 20,
  w: 100,
  h: 80,
  z: 1,
  text: "Plan",
  color: "#fff1a8",
  fill: null,
  rotation: 0,
  shape: null,
  src: null,
  taskId: null,
};

describe("CanvasStage", () => {
  it("renders overlays, hints and item controls, and reports browser events", async () => {
    const onPointerDown = vi.fn();
    const onPointerMove = vi.fn();
    const onPointerUp = vi.fn();
    const onDoubleClick = vi.fn();
    const onDragOver = vi.fn();
    const onDrop = vi.fn();
    const onFocusItem = vi.fn();
    const onFileChosen = vi.fn();
    const onEditorMount = vi.fn();
    const onEditorUnmount = vi.fn();
    const task = { id: "t1", title: "Release checklist", status: "ready" };
    const { container, getByRole, getByText, rerender } = render(CanvasStage, {
      props: {
        items: [note],
        selected: ["n1"],
        single: note,
        editingId: "n1",
        fresh: ["n1"],
        marquee: { x: 0, y: 0, w: 50, h: 40 },
        ghosts: [{ box: { x: 0, y: 0, w: 10, h: 10 }, rotation: 0 }],
        trail: [
          { x: 0, y: 0 },
          { x: 10, y: 10 },
        ],
        draft: { shape: "line", x: 0, y: 0, w: 20, h: 20 },
        touchDevice: true,
        empty: true,
        notice: "Image could not be read.",
        announcement: "Moved Plan",
        taskOf: () => task,
        onPointerDown,
        onPointerMove,
        onPointerUp,
        onDoubleClick,
        onDragOver,
        onDrop,
        onFocusItem,
        onFileChosen,
        onEditorMount,
        onEditorUnmount,
      },
    });
    const stage = getByRole("region", { name: "Whiteboard" });
    expect(getByText(/Pick a tool, then tap or drag/)).toBeTruthy();
    expect(getByText("Image could not be read.")).toBeTruthy();
    expect(container.querySelector(".wb-marquee")).not.toBeNull();
    expect(container.querySelector(".wb-ghost")).not.toBeNull();
    expect(container.querySelector(".wb-trail line")).not.toBeNull();
    expect(container.querySelector(".wb-trail-line line")).not.toBeNull();
    expect(container.querySelector('[data-item="n1"] .wb-text')?.textContent).toContain("Plan");
    expect(onEditorMount).toHaveBeenCalled();

    await fireEvent.pointerDown(stage);
    await fireEvent.pointerMove(stage);
    await fireEvent.pointerUp(stage);
    await fireEvent.pointerCancel(stage);
    await fireEvent.doubleClick(stage);
    await fireEvent.dragOver(stage);
    await fireEvent.drop(stage);
    await fireEvent.focus(container.querySelector('[data-item="n1"]')!);
    await fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [] } });
    expect(onPointerDown).toHaveBeenCalled();
    expect(onPointerMove).toHaveBeenCalled();
    expect(onPointerUp).toHaveBeenCalledTimes(2);
    expect(onDoubleClick).toHaveBeenCalledTimes(1);
    expect(onDragOver).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onFocusItem).toHaveBeenCalledWith("n1");
    expect(onFileChosen).toHaveBeenCalledTimes(1);

    await rerender({ items: [note], editingId: null, draft: { shape: "rect", x: 0, y: 0, w: 20, h: 20 }, empty: true, touchDevice: false });
    expect(getByText(/Pick a tool and click or drag/)).toBeTruthy();
    expect(container.querySelector(".wb-preview.wb-rect")).not.toBeNull();
    expect(onEditorUnmount).toHaveBeenCalled();
  });
});
