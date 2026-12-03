<script lang="ts">
  import CanvasItem from "./CanvasItem.svelte";
  import { boxStyle } from "../../lib/canvas/item-view";
  import { describeItem, normalizeBox, type Box, type View, type WhiteboardItem } from "../../lib/canvas/whiteboard";
  import type { TaskRef } from "../../lib/canvas/item-view";

  export let stage: HTMLElement | undefined = undefined;
  export let fileInput: HTMLInputElement | undefined = undefined;
  export let topOffset = 52;
  export let cursor = "default";
  export let grid = 24;
  export let view: View = { x: 0, y: 0, zoom: 1 };
  export let items: WhiteboardItem[] = [];
  export let selected: string[] = [];
  export let single: WhiteboardItem | null = null;
  export let editingId: string | null = null;
  export let fresh: string[] = [];
  export let dark = false;
  export let taskOf: (item: WhiteboardItem) => TaskRef | undefined = () => undefined;
  export let marquee: Box | null = null;
  export let ghosts: { box: Box; rotation: number }[] = [];
  export let trail: { x: number; y: number }[] = [];
  export let draft: { x: number; y: number; w: number; h: number; shape: "rect" | "ellipse" | "line" | "arrow" } | null = null;
  export let touchDevice = false;
  export let empty = false;
  export let notice = "";
  export let announcement = "";
  export let onPointerDown: (event: PointerEvent) => void = () => {};
  export let onPointerMove: (event: PointerEvent) => void = () => {};
  export let onPointerUp: (event: PointerEvent) => void = () => {};
  export let onDoubleClick: (event: MouseEvent) => void = () => {};
  export let onDragOver: (event: DragEvent) => void = () => {};
  export let onDrop: (event: DragEvent) => void = () => {};
  export let onFocusItem: (id: string) => void = () => {};
  export let onEditorMount: (node: HTMLElement) => void = () => {};
  export let onEditorUnmount: (node: HTMLElement) => void = () => {};
  export let onFileChosen: (event: Event) => void = () => {};
</script>

<section
  class="wb-stage"
  bind:this={stage}
  style={`top:${topOffset}px;cursor:${cursor};background-size:${grid}px ${grid}px;background-position:${view.x}px ${view.y}px;`}
  aria-label="Whiteboard"
  on:pointerdown={onPointerDown}
  on:pointermove={onPointerMove}
  on:pointerup={onPointerUp}
  on:pointercancel={onPointerUp}
  on:dblclick={onDoubleClick}
  on:dragover={onDragOver}
  on:drop={onDrop}
>
  <h1 class="wb-sr">Canvas</h1>
  <div class="wb-world" style={`transform:translate(${view.x}px,${view.y}px) scale(${view.zoom});`}>
    {#each items as item (item.id)}
      <CanvasItem
        {item}
        selected={selected.includes(item.id)}
        handles={selected.includes(item.id) && !!single && single.id === item.id && !editingId}
        editing={editingId === item.id}
        fresh={fresh.includes(item.id)}
        {dark}
        task={taskOf(item)}
        label={describeItem(item, taskOf(item)?.title)}
        onFocus={() => onFocusItem(item.id)}
        {onEditorMount}
        {onEditorUnmount}
      />
    {/each}
    {#if marquee}<div class="wb-marquee" style={boxStyle(marquee)}></div>{/if}
    {#each ghosts as ghost, ghostIndex (ghostIndex)}
      <div class="wb-ghost" style={`${boxStyle(ghost.box)}rotate:${ghost.rotation}deg;`}></div>
    {/each}
    {#if trail.length > 1}
      <svg class="wb-trail" width="1" height="1" overflow="visible" aria-hidden="true">
        {#each trail.slice(1) as point, index (index)}
          <line x1={trail[index].x} y1={trail[index].y} x2={point.x} y2={point.y} stroke-opacity={((index + 1) / trail.length) * 0.5} />
        {/each}
      </svg>
    {/if}
    {#if draft && (draft.shape === "line" || draft.shape === "arrow")}
      <svg class="wb-trail-line" width="1" height="1" overflow="visible" aria-hidden="true">
        <line x1={draft.x} y1={draft.y} x2={draft.x + draft.w} y2={draft.y + draft.h} />
      </svg>
    {:else if draft}
      {@const shown = normalizeBox(draft.x, draft.y, draft.x + draft.w, draft.y + draft.h)}
      <CanvasItem preview={{ shape: draft.shape, box: shown }} />
    {/if}
  </div>

  <slot />
  {#if empty}
    <p class="wb-hint">
      {touchDevice
        ? "Pick a tool, then tap or drag. Drag empty space to move, pinch to zoom."
        : "Pick a tool and click or drag. Drop or paste an image. Scroll to move, Ctrl and scroll to zoom."}
    </p>
  {/if}
  {#if notice}<p class="wb-notice" role="status">{notice}</p>{/if}

  <p class="wb-sr" role="status" aria-live="polite">{announcement}</p>
  <input bind:this={fileInput} class="wb-file" type="file" accept="image/*" multiple on:change={onFileChosen} />
</section>

<style>
  .wb-stage {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 5;
    overflow: hidden;
    background-color: var(--tz-canvas);
    background-image: radial-gradient(circle, color-mix(in srgb, var(--tz-ink) 16%, transparent) 1px, transparent 1.4px);
    touch-action: none;
    user-select: none;
  }
  .wb-world {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
    transform-origin: 0 0;
  }
  .wb-ghost {
    position: absolute;
    box-sizing: border-box;
    border: 1.5px dashed color-mix(in srgb, var(--tz-ink) 35%, transparent);
    border-radius: 10px;
    opacity: 0.6;
    pointer-events: none;
    animation: wb-ghost-fade 700ms ease-out forwards;
  }
  .wb-trail {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    overflow: visible;
  }
  .wb-trail line,
  .wb-trail-line line {
    stroke: var(--tz-primary);
    stroke-width: 2;
    stroke-linecap: round;
  }
  .wb-trail-line {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    overflow: visible;
  }
  .wb-trail-line line {
    stroke-dasharray: 6 6;
    stroke-opacity: 0.5;
  }
  @keyframes wb-ghost-fade {
    0% {
      opacity: 0.7;
    }
    100% {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .wb-ghost {
      animation: none;
    }
  }
  .wb-marquee {
    position: absolute;
    border: 1px solid var(--tz-primary);
    background: color-mix(in srgb, var(--tz-primary) 8%, transparent);
    pointer-events: none;
  }
  .wb-hint,
  .wb-notice {
    position: absolute;
    left: 50%;
    bottom: 16px;
    transform: translateX(-50%);
    margin: 0;
    padding: 8px 12px;
    border: 1px solid var(--tz-border);
    border-radius: 0;
    background: var(--tz-surface);
    color: var(--tz-muted);
    font-size: 13px;
    box-shadow: none;
    white-space: nowrap;
    pointer-events: none;
  }

  .wb-hint {
    left: 12px;
    transform: none;
  }
  .wb-notice {
    top: 64px;
    bottom: auto;
    border-color: var(--tz-urgent);
    color: var(--tz-urgent);
  }
  @media (max-width: 760px) {
    .wb-hint {
      bottom: calc(132px + env(safe-area-inset-bottom, 0px));
      width: max-content;
      max-width: calc(100% - 24px);
      white-space: normal;
      text-align: center;
    }
    .wb-notice {
      top: 70px;
    }
  }
  .wb-file {
    display: none;
  }

  .wb-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
</style>
