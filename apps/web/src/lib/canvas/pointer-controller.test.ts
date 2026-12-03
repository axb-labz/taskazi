// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { createPointerController } from "./pointer-controller";
import type { CanvasHost } from "./canvas-host";
import type { WhiteboardItem } from "./whiteboard";

function item(id = "n1", overrides: Partial<WhiteboardItem> = {}): WhiteboardItem {
  return {
    id,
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
    ...overrides,
  };
}

function makeHost(items: WhiteboardItem[] = []) {
  const state = {
    view: { x: 0, y: 0, zoom: 1 },
    tool: "select" as CanvasHost["tool"],
    selected: [] as string[],
    editingId: null as string | null,
    overrides: {} as CanvasHost["overrides"],
    optimistic: [] as WhiteboardItem[],
    marquee: null as CanvasHost["marquee"],
    draft: null as CanvasHost["draft"],
    trail: [] as CanvasHost["trail"],
    ghosts: [] as CanvasHost["ghosts"],
    gesture: null as CanvasHost["gesture"],
    taskPicker: null as CanvasHost["taskPicker"],
    pendingImage: null as CanvasHost["pendingImage"],
    spaceDown: false,
    editEl: null as HTMLElement | null,
    undoHistory: { past: [], future: [] } as unknown as CanvasHost["undoHistory"],
    commit: vi.fn(async () => {}),
    create: vi.fn(async () => {}),
    finishEditing: vi.fn(),
    startEditing: vi.fn(),
    openItem: vi.fn(),
    markFresh: vi.fn(),
    announce: vi.fn(),
    setNotice: vi.fn(),
    settleNudge: vi.fn(async () => {}),
    undo: vi.fn(),
    redo: vi.fn(),
    duplicateSelected: vi.fn(),
    deleteSelected: vi.fn(),
    openFilePicker: vi.fn(),
    localPoint: vi.fn((point: { clientX: number; clientY: number }) => ({ sx: point.clientX, sy: point.clientY })),
    capturePointer: vi.fn(),
    get displayItems() {
      return [...items.map((entry) => ({ ...entry, ...(state.overrides[entry.id] ?? {}) })), ...state.optimistic];
    },
    get selectedItems() {
      return state.displayItems.filter((entry) => state.selected.includes(entry.id));
    },
    get single() {
      return state.selectedItems.length === 1 ? state.selectedItems[0] : null;
    },
    get formatTarget() {
      return state.single;
    },
  };
  return { state, host: state as unknown as CanvasHost };
}

function pointer(target: Element, fields: Record<string, unknown> = {}) {
  return {
    target,
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    shiftKey: false,
    clientX: 30,
    clientY: 40,
    timeStamp: 1000,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    ...fields,
  } as unknown as PointerEvent;
}

function target(selector?: string) {
  const element = document.createElement("div");
  if (selector) element.setAttribute("data-item", selector);
  return element;
}

describe("pointer controller", () => {
  it("starts and commits a shape draw, including its preview cleanup", async () => {
    const { host, state } = makeHost();
    state.tool = "arrow";
    const controller = createPointerController(host);
    const down = pointer(target(), { clientX: 20, clientY: 30 });
    controller.down(down);
    expect(state.draft?.shape).toBe("arrow");
    expect(host.capturePointer).toHaveBeenCalledWith(1);
    controller.move(pointer(target(), { clientX: 80, clientY: 70 }));
    expect(state.draft?.w).toBe(60);
    await controller.up(pointer(target(), { clientX: 80, clientY: 70 }));
    expect(host.create).toHaveBeenCalledWith(expect.objectContaining({ kind: "shape", shape: "arrow" }));
    expect(state.draft).toBeNull();
    expect(state.trail).toEqual([]);
  });

  it("creates a text item optimistically and switches it into edit mode", () => {
    const { host, state } = makeHost();
    state.tool = "text";
    const controller = createPointerController(host);
    controller.down(pointer(target(), { clientX: 40, clientY: 50 }));
    expect(state.tool).toBe("select");
    expect(state.optimistic).toHaveLength(1);
    expect(state.optimistic[0].kind).toBe("text");
    expect(state.selected).toEqual([state.optimistic[0].id]);
    expect(state.editingId).toBe(state.optimistic[0].id);
    expect(host.commit).toHaveBeenCalledTimes(1);
    expect(host.markFresh).toHaveBeenCalledWith(state.optimistic[0].id);
  });

  it("opens task placement or the file picker at the clicked world point", () => {
    const { host, state } = makeHost();
    const controller = createPointerController(host);
    state.tool = "task";
    controller.down(pointer(target(), { clientX: 42, clientY: 53 }));
    expect(state.taskPicker).toEqual({ x: 42, y: 53 });
    state.tool = "image";
    controller.down(pointer(target(), { clientX: 60, clientY: 70 }));
    expect(state.pendingImage).toEqual({ x: 60, y: 70 });
    expect(host.openFilePicker).toHaveBeenCalledTimes(1);
    expect(state.tool).toBe("select");
  });

  it("selects, toggles and begins moving an item, but ignores a removed selection", () => {
    const current = item("a");
    const { host, state } = makeHost([current]);
    const controller = createPointerController(host);
    controller.down(pointer(target("a")));
    expect(state.selected).toEqual(["a"]);
    expect(state.gesture?.kind).toBe("move");
    controller.down(pointer(target("a"), { shiftKey: true }));
    expect(state.selected).toEqual([]);
    expect(state.gesture?.kind).toBe("move");
    state.selected = ["missing"];
    controller.down(pointer(target("a"), { shiftKey: true }));
    expect(state.selected).toEqual(["missing", "a"]);
  });

  it("starts resize, rotation and line-endpoint gestures only on matching handles", () => {
    const shape = item("s", { kind: "shape", shape: "rect" });
    const { host, state } = makeHost([shape]);
    const controller = createPointerController(host);
    state.selected = ["s"];
    const resize = document.createElement("span");
    resize.dataset.handle = "se";
    controller.down(pointer(resize));
    expect(state.gesture?.kind).toBe("resize");
    const rotate = document.createElement("span");
    rotate.dataset.handle = "rotate";
    controller.down(pointer(rotate));
    expect(state.gesture?.kind).toBe("rotate");
    const line = item("l", { kind: "shape", shape: "line" });
    const lineHost = makeHost([line]);
    lineHost.state.selected = ["l"];
    const endpointController = createPointerController(lineHost.host);
    const end = document.createElement("span");
    end.dataset.handle = "end";
    endpointController.down(pointer(end));
    expect(lineHost.state.gesture?.kind).toBe("endpoint");
    expect(lineHost.state.gesture).toMatchObject({ which: "end", id: "l" });
  });

  it("pans with middle-click or Space and ignores unrelated mouse buttons", () => {
    const { host, state } = makeHost();
    const controller = createPointerController(host);
    controller.down(pointer(target(), { button: 2 }));
    expect(state.gesture).toBeNull();
    const middle = pointer(target(), { button: 1 });
    controller.down(middle);
    expect(middle.preventDefault).toHaveBeenCalled();
    expect(state.gesture?.kind).toBe("pan");
    state.gesture = null;
    state.spaceDown = true;
    controller.down(pointer(target()));
    expect((state.gesture as CanvasHost["gesture"])?.kind).toBe("pan");
  });

  it("uses two touch points to pinch, ignores a third, and opens an item on a quick second tap", () => {
    const { host, state } = makeHost([item("a")]);
    const controller = createPointerController(host);
    controller.down(pointer(target(), { pointerType: "touch", pointerId: 1, timeStamp: 1000, clientX: 0, clientY: 0 }));
    controller.down(pointer(target(), { pointerType: "touch", pointerId: 2, timeStamp: 1010, clientX: 100, clientY: 0 }));
    expect(state.gesture).toBeNull();
    controller.move(pointer(target(), { pointerType: "touch", pointerId: 2, timeStamp: 1020, clientX: 200, clientY: 0 }));
    expect(state.view.zoom).toBeGreaterThan(1);
    controller.up(pointer(target(), { pointerType: "touch", pointerId: 1, timeStamp: 1030 }));
    controller.up(pointer(target(), { pointerType: "touch", pointerId: 2, timeStamp: 1040 }));
    controller.down(pointer(target("a"), { pointerType: "touch", pointerId: 3, timeStamp: 1100 }));
    controller.up(pointer(target("a"), { pointerType: "touch", pointerId: 3, timeStamp: 1110 }));
    controller.down(pointer(target("a"), { pointerType: "touch", pointerId: 4, timeStamp: 1200 }));
    expect(host.openItem).toHaveBeenCalledWith("a");
  });

  it("ignores pointer input inside the editor and uses focus only when the pointer did not select", () => {
    const { host, state } = makeHost([item("a")]);
    const controller = createPointerController(host);
    state.editingId = "a";
    const editor = document.createElement("div");
    editor.dataset.editing = "a";
    controller.down(pointer(editor));
    controller.up(pointer(editor));
    expect(host.finishEditing).not.toHaveBeenCalled();
    state.editingId = null;
    controller.focusItem("a");
    expect(state.selected).toEqual(["a"]);
    controller.focusItem("a");
    expect(state.selected).toEqual(["a"]);
  });
});
