import { describe, expect, it } from "vitest";
import { pinchView, startPinch } from "./pinch";

describe("two-finger zoom", () => {
  it("keeps the world point under the starting midpoint under the fingers", () => {
    const view = { x: 0, y: 0, zoom: 1 };
    const pinch = startPinch({ x: 100, y: 100 }, { x: 200, y: 100 }, view);
    const next = pinchView(pinch, { x: 100, y: 100 }, { x: 200, y: 100 });
    expect(next).toEqual({ zoom: 1, x: 0, y: 0 });
  });

  it("zooms in as the fingers spread apart, and out as they close", () => {
    const pinch = startPinch({ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 0, y: 0, zoom: 1 });
    expect(pinchView(pinch, { x: 50, y: 100 }, { x: 250, y: 100 }).zoom).toBeCloseTo(2);
    expect(pinchView(pinch, { x: 120, y: 100 }, { x: 180, y: 100 }).zoom).toBeCloseTo(0.6);
  });

  it("pans with the midpoint when the fingers move together", () => {
    const pinch = startPinch({ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 0, y: 0, zoom: 1 });
    const moved = pinchView(pinch, { x: 130, y: 140 }, { x: 230, y: 140 });
    expect(moved.zoom).toBeCloseTo(1);
    expect(moved.x).toBeCloseTo(30);
    expect(moved.y).toBeCloseTo(40);
  });

  it("does not divide by zero when two fingers land on one spot", () => {
    const pinch = startPinch({ x: 5, y: 5 }, { x: 5, y: 5 }, { x: 0, y: 0, zoom: 1 });
    expect(Number.isFinite(pinch.startDist)).toBe(true);
    expect(Number.isFinite(pinchView(pinch, { x: 5, y: 5 }, { x: 6, y: 5 }).zoom)).toBe(true);
  });
});
