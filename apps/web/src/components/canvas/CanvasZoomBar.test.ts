// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CanvasZoomBar from "./CanvasZoomBar.svelte";

afterEach(cleanup);

describe("CanvasZoomBar", () => {
  it("disables undo and redo when there is nothing to step back to", () => {
    const { getByRole } = render(CanvasZoomBar, { props: { canUndo: false, canRedo: true, zoomPercent: 125 } });
    expect((getByRole("button", { name: "Undo" }) as HTMLButtonElement).disabled).toBe(true);
    expect((getByRole("button", { name: "Redo" }) as HTMLButtonElement).disabled).toBe(false);
    expect(getByRole("button", { name: "Reset zoom to 100%" }).textContent?.trim()).toBe("125%");
  });

  it("reports each zoom and history press", async () => {
    const handlers = { onUndo: vi.fn(), onRedo: vi.fn(), onZoomOut: vi.fn(), onZoomReset: vi.fn(), onZoomIn: vi.fn(), onFit: vi.fn() };
    const { getByRole } = render(CanvasZoomBar, { props: { canUndo: true, canRedo: true, ...handlers } });
    await fireEvent.click(getByRole("button", { name: "Undo" }));
    await fireEvent.click(getByRole("button", { name: "Zoom in" }));
    await fireEvent.click(getByRole("button", { name: "Fit all items" }));
    expect(handlers.onUndo).toHaveBeenCalledTimes(1);
    expect(handlers.onZoomIn).toHaveBeenCalledTimes(1);
    expect(handlers.onFit).toHaveBeenCalledTimes(1);
    expect(handlers.onRedo).not.toHaveBeenCalled();
  });
});
