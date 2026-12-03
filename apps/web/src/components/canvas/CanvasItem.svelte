<script lang="ts">
  import { sanitizeRichText } from "../../../../../packages/domain/src/rich-text";
  import { INK_COLORS, itemBox, readableInk, type Box, type CanvasShape, type WhiteboardItem } from "../../lib/canvas/whiteboard";
  import { boxStyle, isLine, itemStyle, statusLabel, taskBorderStyle, type TaskRef } from "../../lib/canvas/item-view";

  export let item: WhiteboardItem | null = null;
  export let preview: { shape: CanvasShape; box: Box } | null = null;
  export let selected = false;

  export let handles = false;
  export let editing = false;
  export let fresh = false;
  export let dark = false;
  export let task: TaskRef | undefined = undefined;
  export let label = "";
  export let onFocus: () => void = () => {};
  export let onEditorMount: (node: HTMLElement) => void = () => {};
  export let onEditorUnmount: (node: HTMLElement) => void = () => {};

  function registerEditor(node: HTMLElement) {
    onEditorMount(node);
    return {
      destroy() {
        onEditorUnmount(node);
      },
    };
  }

  function focusAtEnd(node: HTMLElement) {
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }
</script>

{#if preview}
  <div class={`wb-item wb-preview wb-${preview.shape}`} style={boxStyle(preview.box)}></div>
{:else if item && isLine(item)}
  {@const box = itemBox(item)}
  {@const sx = item.w < 0 ? box.w : 0}
  {@const sy = item.h < 0 ? box.h : 0}
  {@const ex = item.w < 0 ? 0 : box.w}
  {@const ey = item.h < 0 ? 0 : box.h}
  <div
    class="wb-item wb-line"
    class:is-selected={selected}
    class:is-fresh={fresh}
    data-item={item.id}
    style={boxStyle(box)}
    tabindex="0"
    role="button"
    aria-label={label}
    aria-pressed={selected}
    on:focus={onFocus}
  >
    <svg width={Math.max(box.w, 1)} height={Math.max(box.h, 1)} overflow="visible" aria-hidden="true">
      <defs>
        <marker
          id={`wb-arrow-${item.id}`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M0,0 L10,5 L0,10 z" fill={readableInk(item.color ?? INK_COLORS[0], dark)} />
        </marker>
      </defs>
      <path d={`M${sx},${sy} L${ex},${ey}`} fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke" />
      <path
        d={`M${sx},${sy} L${ex},${ey}`}
        fill="none"
        stroke={readableInk(item.color ?? INK_COLORS[0], dark)}
        stroke-width="2.5"
        stroke-linecap="round"
        marker-end={item.shape === "arrow" ? `url(#wb-arrow-${item.id})` : undefined}
        pointer-events="none"
      />
    </svg>
    {#if handles}
      <span class="wb-end" data-handle="start" aria-label="Move the start point" style={`left:${sx}px;top:${sy}px;`}></span>
      <span class="wb-end" data-handle="end" aria-label="Move the end point" style={`left:${ex}px;top:${ey}px;`}></span>
    {/if}
  </div>
{:else if item}
  {@const box = itemBox(item)}
  <div
    class={`wb-item wb-${item.kind}${item.kind === "shape" ? ` wb-${item.shape}` : ""}`}
    class:is-selected={selected}
    class:is-fresh={fresh}
    data-item={item.id}
    tabindex="0"
    role="button"
    aria-label={label}
    aria-pressed={selected}
    on:focus={onFocus}
    style={itemStyle(item, box, dark) + (item.kind === "task" ? taskBorderStyle(task) : "")}
  >
    {#if item.kind === "image" && item.src}
      <img class="wb-image" src={item.src} alt={item.alt ?? ""} draggable="false" />
    {:else if item.kind === "task"}
      <small class="wb-task-id">{task ? task.id : "Task removed"}</small>
      <strong class="wb-task-title">{task ? task.title : "This task was deleted"}</strong>
      {#if task}<span class="wb-task-status">{task.blocker ? "Blocked" : statusLabel(task)}</span>{/if}
    {:else if editing}
      <div class="wb-text is-editing" data-editing={item.id} contenteditable="true" use:registerEditor use:focusAtEnd>
        <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitizeRichText keeps only the markup in rich-text.ts's allowlist -->
        {@html sanitizeRichText(item.text)}
      </div>
    {:else if item.text}
      <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitizeRichText keeps only the markup in rich-text.ts's allowlist -->
      <div class="wb-text">{@html sanitizeRichText(item.text)}</div>
    {/if}
    {#if handles && item.kind !== "task"}
      <span class="wb-rotate" data-handle="rotate" aria-label="Rotate" title="Rotate (Shift snaps to 15 degrees)"></span>
    {/if}
    {#if handles && item.kind !== "image" && item.kind !== "task"}
      <span class="wb-handle" data-handle="se" aria-hidden="true"></span>
    {/if}
  </div>
{/if}

<style>
  .wb-item {
    position: absolute;
    box-sizing: border-box;
    color: var(--tz-ink);
  }
  .wb-item.is-selected {
    outline: 2px solid var(--tz-primary);
    outline-offset: 3px;
  }
  .wb-item:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 3px;
  }

  .wb-sticky {
    padding: 14px 16px;
    font-size: 15px;
    line-height: 1.45;
  }
  .wb-text {
    width: 100%;
    height: 100%;
    font-size: 18px;
    line-height: 1.4;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    outline: none;
    user-select: text;
  }
  .wb-sticky .wb-text {
    overflow: hidden;
  }
  .wb-text.is-editing {
    cursor: text;
  }
  .wb-sticky .wb-text {
    font-size: 15px;
  }
  .wb-text {
    padding: 4px;
  }
  .wb-shape {
    border: 2.5px solid;
    background: transparent;
    display: grid;
    place-items: center;
    padding: 8px;
    text-align: center;
  }
  .wb-rect {
    border-radius: 10px;
  }
  .wb-ellipse {
    border-radius: 50% !important;
  }
  .wb-shape .wb-text {
    font-size: 16px;
    text-align: center;
  }
  .wb-line {
    pointer-events: auto;
  }

  .wb-line svg {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
  }
  .wb-image {
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 4px;
    pointer-events: none;
  }
  .wb-task {
    display: grid;
    align-content: start;
    gap: 6px;
    padding: 12px 14px;
    border: 1px solid var(--tz-border);
    border-radius: 10px;
    background: var(--tz-surface);
    box-shadow: var(--tz-shadow-sm);
  }
  .wb-task-id {
    font:
      11px/1 ui-monospace,
      "Fira Mono",
      monospace;
    color: var(--tz-muted);
  }
  .wb-task-title {
    font-size: 15px;
    font-weight: 500;
    line-height: 1.35;
  }
  .wb-task-status {
    font-size: 12px;
    color: var(--tz-muted);
  }
  .wb-rotate {
    position: absolute;
    left: 50%;
    top: -30px;
    width: 14px;
    height: 14px;
    margin-left: -7px;
    border: 2px solid var(--tz-primary);
    border-radius: 50%;
    background: var(--tz-surface);
    cursor: grab;
  }
  .wb-rotate::before {
    content: "";
    position: absolute;
    left: 50%;
    top: 14px;
    height: 16px;
    width: 1px;
    background: var(--tz-primary);
  }
  .wb-end {
    position: absolute;
    width: 12px;
    height: 12px;
    margin: -6px 0 0 -6px;
    border: 2px solid var(--tz-primary);
    border-radius: 50%;
    background: var(--tz-surface);
    cursor: move;
  }
  .wb-item.is-fresh {
    animation: wb-appear 420ms cubic-bezier(0.2, 0.7, 0.2, 1);
  }
  @keyframes wb-appear {
    0% {
      opacity: 0;
      scale: 0.92;
      filter: blur(3px);
    }
    100% {
      opacity: 1;
      scale: 1;
      filter: blur(0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .wb-item.is-fresh {
      animation: none;
    }
  }
  .wb-handle {
    position: absolute;
    right: -6px;
    bottom: -6px;
    width: 12px;
    height: 12px;
    border: 2px solid var(--tz-primary);
    border-radius: 3px;
    background: var(--tz-surface);
    cursor: nwse-resize;
  }
  .wb-preview {
    border: 2px dashed var(--tz-primary);
    border-radius: 10px;
    pointer-events: none;
  }
  .wb-preview.wb-ellipse {
    border-radius: 50% !important;
  }

  @media (pointer: coarse) {
    .wb-handle,
    .wb-end {
      width: 22px;
      height: 22px;
      margin: -11px 0 0 -11px;
    }
    .wb-handle {
      margin: 0;
      right: -11px;
      bottom: -11px;
    }
    .wb-rotate {
      width: 22px;
      height: 22px;
      margin-left: -11px;
      top: -40px;
    }
  }
</style>
