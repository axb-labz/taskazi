import { clampZoom, screenToWorld, type View } from "./whiteboard";

export type Point = { x: number; y: number };

export type Pinch = { startDist: number; startZoom: number; startView: View; startMid: Point };

function spacing(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y) || 1;
}

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function startPinch(a: Point, b: Point, view: View): Pinch {
  return { startDist: spacing(a, b), startZoom: view.zoom, startView: view, startMid: midpoint(a, b) };
}

export function pinchView(pinch: Pinch, a: Point, b: Point): View {
  const zoom = clampZoom(pinch.startZoom * (spacing(a, b) / pinch.startDist));
  const mid = midpoint(a, b);
  const anchor = screenToWorld(pinch.startView, pinch.startMid.x, pinch.startMid.y);
  return { zoom, x: mid.x - anchor.x * zoom, y: mid.y - anchor.y * zoom };
}
