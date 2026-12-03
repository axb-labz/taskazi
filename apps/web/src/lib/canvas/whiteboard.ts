import { normalizeAngle } from "../../../../../packages/domain/src/geometry";

export type CanvasKind = "sticky" | "text" | "shape" | "image" | "task";
export type CanvasShape = "rect" | "ellipse" | "line" | "arrow";
export type WhiteboardTool = "select" | "text" | "sticky" | "rect" | "ellipse" | "line" | "arrow" | "task" | "image";

export type WhiteboardItem = {
  id: string;
  kind: CanvasKind;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  text: string;
  color: string | null;
  fill: string | null;
  rotation: number;
  shape: CanvasShape | null;
  src: string | null;
  taskId: string | null;

  alt?: string | null;
};

export type ItemPatch = Partial<Pick<WhiteboardItem, "x" | "y" | "w" | "h" | "z" | "text" | "color" | "fill" | "rotation" | "alt">>;

export type CanvasOp =
  | { type: "create"; item: Partial<WhiteboardItem> & { id: string; kind: CanvasKind; x: number; y: number; w: number; h: number } }
  | { type: "update"; id: string; patch: ItemPatch }
  | { type: "delete"; id: string };

export type Box = { x: number; y: number; w: number; h: number };
export type View = { x: number; y: number; zoom: number };

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;
const MIN_ITEM_SIZE = 24;

export const STICKY_COLORS = ["#fff1a8", "#d9ecff", "#dff5e6", "#ffe0d6", "#ebe4fb"];
export const INK_COLORS = ["#202820", "#246b58", "#3b5bdb", "#b7791f", "#a33b32"];
export const HIGHLIGHT_COLORS = ["#fff1a8", "#c9f2d4", "#cfe6ff", "#ffd6e0"];

export const PICKER_FALLBACK_COLOUR = "#246b58";

export function normalizeHex(value: string): string | null {
  const trimmed = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{3}$/.test(trimmed))
    return `#${trimmed
      .split("")
      .map((digit) => digit + digit)
      .join("")}`;
  if (/^[0-9a-f]{6}$/.test(trimmed)) return `#${trimmed}`;
  return null;
}

export function clampZoom(zoom: number) {
  if (!Number.isFinite(zoom)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToWorld(view: View, screenX: number, screenY: number) {
  return { x: (screenX - view.x) / view.zoom, y: (screenY - view.y) / view.zoom };
}

export function zoomAt(view: View, screenX: number, screenY: number, nextZoom: number): View {
  const zoom = clampZoom(nextZoom);
  const world = screenToWorld(view, screenX, screenY);
  return { zoom, x: screenX - world.x * zoom, y: screenY - world.y * zoom };
}

export function normalizeBox(x1: number, y1: number, x2: number, y2: number): Box {
  return { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) };
}

export function itemBox(item: Pick<WhiteboardItem, "x" | "y" | "w" | "h">): Box {
  return normalizeBox(item.x, item.y, item.x + item.w, item.y + item.h);
}

function boxesOverlap(a: Box, b: Box) {
  return a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
}

function rotatedBox(item: Pick<WhiteboardItem, "x" | "y" | "w" | "h" | "rotation">): Box {
  const box = itemBox(item);
  if (!item.rotation) return box;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const theta = (item.rotation * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const corners = [
    [-box.w / 2, -box.h / 2],
    [box.w / 2, -box.h / 2],
    [box.w / 2, box.h / 2],
    [-box.w / 2, box.h / 2],
  ].map(([x, y]) => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos }));
  const x1 = Math.min(...corners.map((corner) => corner.x));
  const y1 = Math.min(...corners.map((corner) => corner.y));
  const x2 = Math.max(...corners.map((corner) => corner.x));
  const y2 = Math.max(...corners.map((corner) => corner.y));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function itemsInBox(items: WhiteboardItem[], box: Box) {
  return items.filter((item) => boxesOverlap(rotatedBox(item), box)).map((item) => item.id);
}

export function resizedItemBox(item: Pick<WhiteboardItem, "x" | "y" | "w" | "h" | "rotation">, dx: number, dy: number): Box {
  const theta = (item.rotation * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const localDx = dx * cos + dy * sin;
  const localDy = -dx * sin + dy * cos;
  const w = Math.max(MIN_ITEM_SIZE, item.w + localDx);
  const h = Math.max(MIN_ITEM_SIZE, item.h + localDy);
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;

  const cornerX = cx - (item.w / 2) * cos + (item.h / 2) * sin;
  const cornerY = cy - (item.w / 2) * sin - (item.h / 2) * cos;

  const nextCentreX = cornerX + (w / 2) * cos - (h / 2) * sin;
  const nextCentreY = cornerY + (w / 2) * sin + (h / 2) * cos;
  return { x: nextCentreX - w / 2, y: nextCentreY - h / 2, w, h };
}

export function defaultSize(kind: CanvasKind, shape: CanvasShape | null = null): { w: number; h: number } {
  if (kind === "sticky") return { w: 200, h: 160 };
  if (kind === "text") return { w: 240, h: 44 };
  if (kind === "task") return { w: 260, h: 120 };
  if (kind === "image") return { w: 320, h: 200 };
  if (shape === "line" || shape === "arrow") return { w: 160, h: 0 };
  return { w: 160, h: 120 };
}

export function fitImage(naturalW: number, naturalH: number, maxW = 360, maxH = 300) {
  const scale = Math.min(1, maxW / naturalW, maxH / naturalH);
  return { w: Math.max(1, Math.round(naturalW * scale)), h: Math.max(1, Math.round(naturalH * scale)) };
}

export function boundsOf(items: WhiteboardItem[]): Box | null {
  if (!items.length) return null;
  const boxes = items.map(rotatedBox);
  const x1 = Math.min(...boxes.map((box) => box.x));
  const y1 = Math.min(...boxes.map((box) => box.y));
  const x2 = Math.max(...boxes.map((box) => box.x + box.w));
  const y2 = Math.max(...boxes.map((box) => box.y + box.h));
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}

export function fitView(box: Box, viewportW: number, viewportH: number, padding = 64): View {
  const zoom = clampZoom(Math.min(1, (viewportW - padding * 2) / Math.max(box.w, 1), (viewportH - padding * 2) / Math.max(box.h, 1)));
  return {
    zoom,
    x: viewportW / 2 - (box.x + box.w / 2) * zoom,
    y: viewportH / 2 - (box.y + box.h / 2) * zoom,
  };
}

export function nextZ(items: WhiteboardItem[]) {
  return items.reduce((max, item) => Math.max(max, item.z), 0) + 1;
}

export function newItemId() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return `cv_${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

export function rotationFor(centre: { x: number; y: number }, point: { x: number; y: number }, snap = false): number {
  let angle = (Math.atan2(point.y - centre.y, point.x - centre.x) * 180) / Math.PI + 90;
  if (snap) angle = Math.round(angle / 15) * 15;
  return normalizeAngle(angle);
}

export function contrastText(fill: string | null): string {
  if (!fill) return "#202820";
  const value = Number.parseInt(fill.slice(1), 16);
  const luminance = 0.2126 * ((value >> 16) & 255) + 0.7152 * ((value >> 8) & 255) + 0.0722 * (value & 255);
  return luminance < 150 ? "#ffffff" : "#202820";
}

const LINE_EXTENT_LIMIT = 100_000;

export function resizedBox(box: Box, dx: number, dy: number, line: boolean): Box {
  if (line) {
    const bound = (value: number) => Math.min(LINE_EXTENT_LIMIT, Math.max(-LINE_EXTENT_LIMIT, value));
    return { ...box, w: bound(box.w + dx), h: bound(box.h + dy) };
  }
  return { ...box, w: Math.max(MIN_ITEM_SIZE, box.w + dx), h: Math.max(MIN_ITEM_SIZE, box.h + dy) };
}

export function brighten(color: string, amount: number): string {
  const value = Number.parseInt(color.slice(1), 16);
  const channel = (shift: number) => {
    const part = (value >> shift) & 255;
    return Math.round(part + (255 - part) * amount)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

export function readableInk(color: string, dark: boolean): string {
  if (!dark || !/^#[0-9a-f]{6}$/i.test(color)) return color;
  const value = Number.parseInt(color.slice(1), 16);
  const luminance = 0.2126 * ((value >> 16) & 255) + 0.7152 * ((value >> 8) & 255) + 0.0722 * (value & 255);
  return luminance < 110 ? brighten(color, 0.6) : color;
}

const SHAPE_NAMES: Record<CanvasShape, string> = { rect: "Rectangle", ellipse: "Ellipse", line: "Line", arrow: "Arrow" };

export function describeItem(item: Pick<WhiteboardItem, "kind" | "shape" | "text"> & { alt?: string | null }, taskTitle?: string): string {
  const words = item.text
    .replace(/<br\s*\/?>|<\/div>|<\/p>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  const said = words.length > 80 ? `${words.slice(0, 77)}…` : words;
  if (item.kind === "task") return taskTitle ? `Task card: ${taskTitle}` : "Task card, removed";
  if (item.kind === "image") return item.alt ? `Image: ${item.alt}` : "Image";
  if (item.kind === "shape") return [item.shape ? SHAPE_NAMES[item.shape] : "Shape", said].filter(Boolean).join(": ");
  if (item.kind === "sticky") return said ? `Sticky note: ${said}` : "Empty sticky note";
  return said ? `Text: ${said}` : "Empty text";
}
