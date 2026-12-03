import type { Gesture } from "./gestures";
import type { History } from "./history";
import type { Box, CanvasOp, CanvasShape, ItemPatch, View, WhiteboardItem, WhiteboardTool } from "./whiteboard";

export type CanvasDraft = { x: number; y: number; w: number; h: number; shape: CanvasShape };
export type CanvasGhost = { box: Box; rotation: number };
export type Point = { x: number; y: number };

export type CanvasHost = {
  view: View;
  tool: WhiteboardTool;
  selected: string[];
  editingId: string | null;
  overrides: Record<string, ItemPatch>;
  optimistic: WhiteboardItem[];
  marquee: Box | null;
  draft: CanvasDraft | null;
  trail: Point[];
  ghosts: CanvasGhost[];
  gesture: Gesture | null;
  taskPicker: Point | null;
  pendingImage: Point | null;
  spaceDown: boolean;
  readonly displayItems: WhiteboardItem[];
  readonly selectedItems: WhiteboardItem[];
  readonly single: WhiteboardItem | null;
  readonly formatTarget: WhiteboardItem | null;
  editEl: HTMLElement | null;
  undoHistory: History;

  commit(ops: CanvasOp[], undo: CanvasOp[]): Promise<void>;
  create(item: WhiteboardItem): Promise<void>;
  finishEditing(refocus?: boolean): void;
  startEditing(item: WhiteboardItem): void;
  openItem(id: string): void;
  markFresh(id: string): void;
  announce(text: string): void;
  setNotice(text: string): void;
  settleNudge(): Promise<void>;
  undo(): void;
  redo(): void;
  duplicateSelected(): void;
  deleteSelected(): void;
  openFilePicker(): void;
  localPoint(event: { clientX: number; clientY: number }): { sx: number; sy: number };
  capturePointer(pointerId: number): void;
};
