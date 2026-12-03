<script lang="ts">
  import { onDestroy, onMount, tick } from "svelte";
  import type { Gesture } from "../lib/canvas/gestures";
  import { EMPTY_HISTORY, nextRedo, nextUndo, type History } from "../lib/canvas/history";
  import { canFormat, newItem } from "../lib/canvas/operations";
  import { createCommands } from "../lib/canvas/commands";
  import { createTextEditing } from "../lib/canvas/text-edit";
  import CanvasStage from "../components/canvas/CanvasStage.svelte";
  import CanvasToolbar from "../components/canvas/CanvasToolbar.svelte";
  import CanvasZoomBar from "../components/canvas/CanvasZoomBar.svelte";
  import CanvasHistory from "../components/canvas/CanvasHistory.svelte";
  import type { CanvasHistoryEntry } from "../lib/types";
  import CanvasSelectionBar from "../components/canvas/CanvasSelectionBar.svelte";
  import CanvasTaskPicker from "../components/canvas/CanvasTaskPicker.svelte";
  import type { TaskRef } from "../lib/canvas/item-view";
  import type { CanvasHost } from "../lib/canvas/canvas-host";
  import { createPointerController } from "../lib/canvas/pointer-controller";
  import { createNudger } from "../lib/canvas/nudge";
  import { createKeyController } from "../lib/canvas/key-controller";
  import { imageFiles, placeImages } from "../lib/canvas/media";
  import { fitItemsView, wheelView, zoomAround } from "../lib/canvas/view-controls";
  import {
    boundsOf,
    clampZoom,
    defaultSize,
    fitView,
    screenToWorld,
    zoomAt,
    type Box,
    type CanvasOp,
    type CanvasShape,
    type ItemPatch,
    type View,
    type WhiteboardItem,
    type WhiteboardTool,
  } from "../lib/canvas/whiteboard";

  export let items: WhiteboardItem[] = [];
  export let tasks: TaskRef[] = [];
  export let onBatch: (ops: CanvasOp[]) => Promise<boolean> = async () => false;
  export let onOpenTask: (taskId: string) => void = () => {};

  export let history: CanvasHistoryEntry[] = [];
  export let historyOpen = false;
  export let onHistoryToggle: () => void = () => {};

  let stage: HTMLElement;
  let editEl: HTMLElement | null = null;
  let fileInput: HTMLInputElement;
  let view: View = { x: 0, y: 0, zoom: 1 };
  let viewport = { w: 1200, h: 800 };
  let topOffset = 52;
  let tool: WhiteboardTool = "select";
  let selected: string[] = [];
  let editingId: string | null = null;
  let overrides: Record<string, ItemPatch> = {};
  let optimistic: WhiteboardItem[] = [];
  let marquee: Box | null = null;
  let draft: { x: number; y: number; w: number; h: number; shape: CanvasShape } | null = null;

  let trail: { x: number; y: number }[] = [];
  let ghosts: { box: Box; rotation: number }[] = [];

  let fresh: string[] = [];
  let spaceDown = false;

  let touchDevice = false;
  let gesture: Gesture | null = null;
  let taskPicker: { x: number; y: number } | null = null;
  let pendingImage: { x: number; y: number } | null = null;
  let notice = "";

  let announcement = "";
  let undoHistory: History = EMPTY_HISTORY;

  function pickTool(next: WhiteboardTool) {
    tool = next;
    if (next === "image") {
      pendingImage = null;
      fileInput.click();
      tool = "select";
    }
  }

  function markFresh(id: string) {
    fresh = [...fresh, id];
    setTimeout(() => (fresh = fresh.filter((entry) => entry !== id)), 650);
  }

  $: displayItems = [
    ...items.map((item) => (overrides[item.id] ? { ...item, ...overrides[item.id] } : item)),
    ...optimistic.filter((extra) => !items.some((item) => item.id === extra.id)),
  ];
  $: selectedItems = displayItems.filter((item) => selected.includes(item.id));
  $: single = selectedItems.length === 1 ? selectedItems[0] : null;
  $: fillable = selectedItems.filter(isFillable);
  $: shapes = selectedItems.filter((item) => item.kind === "shape");
  $: stickies = selectedItems.filter((item) => item.kind === "sticky");

  $: selectionBar = (() => {
    const bounds = boundsOf(selectedItems);
    if (!bounds) return "";

    const half = formatTarget ? Math.min(280, viewport.w / 2 - 8) : 170;
    const centre = Math.min(Math.max(view.x + (bounds.x + bounds.w / 2) * view.zoom, half), viewport.w - half);
    const top = view.y + bounds.y * view.zoom;

    const barHeight = formatTarget ? 250 : 130;
    return top - 12 - barHeight >= 0
      ? `left:${centre}px;top:${top - 12}px;transform:translate(-50%,-100%);`
      : `left:${centre}px;top:${view.y + (bounds.y + bounds.h) * view.zoom + 12}px;transform:translate(-50%,0);`;
  })();

  $: formatTarget = single && canFormat(single) ? single : null;

  $: imageTarget = single && single.kind === "image" ? single : null;
  $: panning = spaceDown || gesture?.kind === "pan";
  $: stageCursor = panning
    ? gesture?.kind === "pan"
      ? "grabbing"
      : "grab"
    : tool === "select"
      ? "default"
      : tool === "text" || tool === "sticky" || tool === "task" || tool === "image"
        ? "copy"
        : "crosshair";

  let dark = false;
  let themeObserver: MutationObserver | null = null;

  function readTheme() {
    dark = getComputedStyle(document.documentElement).colorScheme === "dark";
  }

  function taskFor(item: WhiteboardItem) {
    return tasks.find((task) => task.id === item.taskId);
  }

  function localPoint(event: { clientX: number; clientY: number }) {
    const rect = stage.getBoundingClientRect();
    return { sx: event.clientX - rect.left, sy: event.clientY - rect.top };
  }

  function viewCenterWorld() {
    return screenToWorld(view, viewport.w / 2, viewport.h / 2);
  }

  function isFillable(item: WhiteboardItem) {
    return item.kind === "shape" && (item.shape === "rect" || item.shape === "ellipse");
  }

  async function formatText(command: string, value?: string) {
    if (!editEl) {
      const item = formatTarget;
      if (!item) return;
      startEditing(item);
      await tick();
      if (!editEl) return;
      const range = document.createRange();
      range.selectNodeContents(editEl);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    if (document.activeElement !== editEl) editEl?.focus();

    document.execCommand("styleWithCSS", false, String(command === "foreColor" || command === "hiliteColor"));
    document.execCommand(command, false, value);
  }

  const host: CanvasHost = {
    get view() {
      return view;
    },
    set view(next) {
      view = next;
    },
    get tool() {
      return tool;
    },
    set tool(next) {
      tool = next;
    },
    get selected() {
      return selected;
    },
    set selected(next) {
      selected = next;
    },
    get editingId() {
      return editingId;
    },
    set editingId(next) {
      editingId = next;
    },
    get overrides() {
      return overrides;
    },
    set overrides(next) {
      overrides = next;
    },
    get optimistic() {
      return optimistic;
    },
    set optimistic(next) {
      optimistic = next;
    },
    get marquee() {
      return marquee;
    },
    set marquee(next) {
      marquee = next;
    },
    get draft() {
      return draft;
    },
    set draft(next) {
      draft = next;
    },
    get trail() {
      return trail;
    },
    set trail(next) {
      trail = next;
    },
    get ghosts() {
      return ghosts;
    },
    set ghosts(next) {
      ghosts = next;
    },
    get gesture() {
      return gesture;
    },
    set gesture(next) {
      gesture = next;
    },
    get taskPicker() {
      return taskPicker;
    },
    set taskPicker(next) {
      taskPicker = next;
    },
    get pendingImage() {
      return pendingImage;
    },
    set pendingImage(next) {
      pendingImage = next;
    },
    get spaceDown() {
      return spaceDown;
    },
    set spaceDown(next) {
      spaceDown = next;
    },
    get formatTarget() {
      return formatTarget;
    },
    get editEl() {
      return editEl;
    },
    set editEl(next) {
      editEl = next;
    },
    get undoHistory() {
      return undoHistory;
    },
    set undoHistory(next) {
      undoHistory = next;
    },
    setNotice: (text) => {
      notice = text;
    },
    announce: (text) => {
      announcement = text;
    },
    get displayItems() {
      return displayItems;
    },
    get selectedItems() {
      return selectedItems;
    },
    get single() {
      return single;
    },
    commit: (ops, undoOps) => commit(ops, undoOps),
    create: (item) => create(item),
    finishEditing: (refocus) => finishEditing(refocus),
    startEditing: (item) => startEditing(item),
    openItem: (id) => openItem(id),
    markFresh: (id) => markFresh(id),
    settleNudge: () => nudge.settle(),
    undo: () => void undo(),
    redo: () => void redo(),
    duplicateSelected: () => void duplicateSelected(),
    deleteSelected: () => void deleteSelected(),
    openFilePicker: () => fileInput.click(),
    localPoint: (event) => localPoint(event),
    capturePointer: (pointerId) => stage.setPointerCapture(pointerId),
  };
  const nudge = createNudger(host);
  const pointer = createPointerController(host);
  const keys = createKeyController(host, nudge);
  const commands = createCommands(host, (ops) => onBatch(ops));
  const { commit, undo, redo, create, deleteSelected, duplicateSelected, describeImage, recolour, bringToFront } = commands;
  const { finishEditing, startEditing, openItem } = createTextEditing(host, {
    onOpenTask: (taskId) => onOpenTask(taskId),
    commit,
  });
  const { down: onPointerDown, move: onPointerMove, up: onPointerUp, doubleClick: onDoubleClick, focusItem } = pointer;

  function zoomBy(factor: number) {
    view = zoomAround(view, viewport, view.zoom * factor);
  }

  function resetZoom() {
    view = zoomAround(view, viewport, 1);
  }

  function fitAll() {
    view = fitItemsView(displayItems, viewport);
  }

  function onWheel(event: WheelEvent) {
    event.preventDefault();
    const { sx, sy } = localPoint(event);
    view = wheelView(view, event, sx, sy);
  }

  function onDragOver(event: DragEvent) {
    if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
  }

  function onDrop(event: DragEvent) {
    const files = imageFiles(event.dataTransfer?.files);
    if (!files.length) return;
    event.preventDefault();
    const { sx, sy } = localPoint(event);
    void placeFiles(files, screenToWorld(view, sx, sy));
  }

  async function placeFiles(files: File[], point: { x: number; y: number }) {
    const message = await placeImages(files, point, displayItems, create);
    if (message) notice = message;
  }

  function onFileChosen(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = "";
    const point = pendingImage ?? viewCenterWorld();
    pendingImage = null;
    void placeFiles(files, point);
  }

  function onPaste(event: ClipboardEvent) {
    const files = imageFiles(event.clipboardData?.files);
    if (!files.length) return;
    event.preventDefault();
    void placeFiles(files, viewCenterWorld());
  }

  function placeTask(taskId: string) {
    if (!taskPicker) return;
    const task = tasks.find((entry) => entry.id === taskId);
    const size = defaultSize("task");
    const point = taskPicker;
    taskPicker = null;
    if (task) void create(newItem("task", { x: point.x, y: point.y, ...size }, displayItems, { taskId }));
  }

  function measure() {
    viewport = { w: stage.clientWidth, h: stage.clientHeight };
    topOffset = document.querySelector(".workspace-topbar")?.getBoundingClientRect().bottom ?? 52;
  }

  onMount(() => {
    measure();
    touchDevice = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
    readTheme();
    themeObserver = new MutationObserver(readTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    stage.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", keys.down);
    window.addEventListener("keyup", keys.up);
    window.addEventListener("blur", keys.blur);
    window.addEventListener("paste", onPaste);
    window.addEventListener("resize", measure);
  });

  onDestroy(() => {
    void nudge.settle();
    if (!stage) return;
    stage.removeEventListener("wheel", onWheel);
    window.removeEventListener("keydown", keys.down);
    window.removeEventListener("keyup", keys.up);
    window.removeEventListener("blur", keys.blur);
    themeObserver?.disconnect();
    window.removeEventListener("paste", onPaste);
    window.removeEventListener("resize", measure);
  });

  $: grid = 24 * view.zoom;
</script>

<CanvasStage
  bind:stage
  bind:fileInput
  {topOffset}
  cursor={stageCursor}
  {grid}
  {view}
  items={displayItems}
  {selected}
  {single}
  {editingId}
  {fresh}
  {dark}
  taskOf={taskFor}
  {marquee}
  {ghosts}
  {trail}
  {draft}
  {touchDevice}
  empty={!displayItems.length}
  {notice}
  {announcement}
  {onPointerDown}
  {onPointerMove}
  {onPointerUp}
  {onDoubleClick}
  {onDragOver}
  {onDrop}
  onFocusItem={focusItem}
  onEditorMount={(node) => (editEl = node)}
  onEditorUnmount={(node) => {
    if (editEl === node) editEl = null;
  }}
  {onFileChosen}
>
  {#if taskPicker}
    <CanvasTaskPicker
      style={`left:${Math.max(8, Math.min(taskPicker.x * view.zoom + view.x, viewport.w - 280))}px;top:${Math.max(8, Math.min(taskPicker.y * view.zoom + view.y, viewport.h - 340))}px;`}
      {tasks}
      onPlace={placeTask}
    />
  {/if}

  <CanvasToolbar {tool} onPick={pickTool} />

  {#if selectedItems.length}
    <CanvasSelectionBar
      style={selectionBar}
      {formatTarget}
      {dark}
      {fillable}
      {shapes}
      {stickies}
      {imageTarget}
      outlineAllowNone={shapes.every(isFillable)}
      onAlt={(text) => {
        if (imageTarget) describeImage(imageTarget, text);
      }}
      onFormat={formatText}
      onFill={(color) => recolour(fillable, "fill", color)}
      onOutline={(color) => recolour(shapes, "color", color)}
      onColour={(color) => recolour(stickies, "color", color)}
      onFront={bringToFront}
      onDuplicate={duplicateSelected}
      onDelete={deleteSelected}
    />
  {/if}

  <CanvasZoomBar
    canUndo={nextUndo(undoHistory) !== undefined}
    canRedo={nextRedo(undoHistory) !== undefined}
    {historyOpen}
    onHistory={onHistoryToggle}
    zoomPercent={Math.round(clampZoom(view.zoom) * 100)}
    onUndo={undo}
    onRedo={redo}
    onZoomOut={() => zoomBy(0.8)}
    onZoomReset={resetZoom}
    onZoomIn={() => zoomBy(1.25)}
    onFit={fitAll}
  />
  <CanvasHistory entries={history} open={historyOpen} onClose={onHistoryToggle} />
</CanvasStage>
