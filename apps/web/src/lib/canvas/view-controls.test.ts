import { describe, expect, it } from "vitest";
import { fitItemsView, wheelView, zoomAround } from "./view-controls";
import type { WhiteboardItem } from "./whiteboard";

const viewport = { w: 800, h: 600 };

describe("zoomAround", () => {
  it("zooms about the centre of the stage, so that point stays where it was", () => {
    const next = zoomAround({ x: 0, y: 0, zoom: 1 }, viewport, 2);
    expect(next.zoom).toBe(2);

    expect((400 - next.x) / next.zoom).toBeCloseTo(400);
    expect((300 - next.y) / next.zoom).toBeCloseTo(300);
  });
});

describe("fitItemsView", () => {
  it("shows the origin at 100% when there is nothing on the canvas", () => {
    expect(fitItemsView([], viewport)).toEqual({ x: 0, y: 0, zoom: 1 });
  });

  it("frames the items", () => {
    const items = [{ id: "a", x: 0, y: 0, w: 2000, h: 1500 }] as WhiteboardItem[];
    const view = fitItemsView(items, viewport);
    expect(view.zoom).toBeLessThan(1);
  });
});

describe("wheelView", () => {
  const view = { x: 10, y: 20, zoom: 1 };
  const wheel = (extra: Partial<{ ctrlKey: boolean; metaKey: boolean; deltaX: number; deltaY: number }> = {}) => ({
    ctrlKey: false,
    metaKey: false,
    deltaX: 0,
    deltaY: 0,
    ...extra,
  });

  it("pans by the wheel movement without a modifier", () => {
    expect(wheelView(view, wheel({ deltaX: 5, deltaY: 7 }), 0, 0)).toEqual({ x: 5, y: 13, zoom: 1 });
  });

  it("zooms about the pointer with Ctrl or Cmd held", () => {
    expect(wheelView(view, wheel({ ctrlKey: true, deltaY: -100 }), 50, 50).zoom).toBeGreaterThan(1);
    expect(wheelView(view, wheel({ metaKey: true, deltaY: 100 }), 50, 50).zoom).toBeLessThan(1);
  });
});
