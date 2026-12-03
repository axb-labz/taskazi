<script lang="ts">
  import { colourLabel, colourVar, statusColourVar } from "../../lib/tasks/task-colour";
  import { priorityLabel } from "../../lib/tasks/priority";
  import { checklistProgress, dueFor, type BoardCard } from "../../lib/tasks/board-card";
  import type { BoardColumn } from "../../lib/tasks/task-list";

  export let column: { status: BoardColumn; label: string };
  export let items: BoardCard[] = [];
  export let today = "";
  export let overKey = "";
  export let overIndex = -1;
  export let dragId = "";
  export let composing = false;
  export let canAdd = false;
  export let draftTitle = "";
  export let labelOf: (status: BoardColumn) => string = (status) => status;
  export let onColumnOver: (event: DragEvent, status: BoardColumn, count: number) => void = () => {};
  export let onColumnLeave: (event: DragEvent, status: BoardColumn) => void = () => {};
  export let onColumnDrop: (event: DragEvent, status: BoardColumn) => void = () => {};
  export let onCardOver: (event: DragEvent, status: BoardColumn, index: number) => void = () => {};
  export let onCardDrop: (event: DragEvent, status: BoardColumn) => void = () => {};
  export let onStartDrag: (event: DragEvent, task: BoardCard) => void = () => {};
  export let onEndDrag: () => void = () => {};
  export let onCardKey: (event: KeyboardEvent, task: BoardCard, status: BoardColumn) => void = () => {};
  export let onOpenTask: (taskId: string) => void = () => {};
  export let onStartCompose: (status: BoardColumn) => void = () => {};
  export let onSubmitDraft: (status: BoardColumn) => void = () => {};
  export let onCancelCompose: () => void = () => {};

  function focusOnMount(node: HTMLElement) {
    node.focus();
  }
</script>

<div
  class="kcol"
  style={`--hue:${statusColourVar(column.status)};`}
  class:is-over={overKey === column.status}
  class:is-blocked={column.status === "blocked"}
  role="group"
  aria-label={`${column.label}, ${items.length} tasks`}
  on:dragover={(event) => onColumnOver(event, column.status, items.length)}
  on:dragleave={(event) => onColumnLeave(event, column.status)}
  on:drop={(event) => onColumnDrop(event, column.status)}
>
  <div class="kcol-head">
    <span class="kcol-dot" aria-hidden="true"></span>
    <h2>{column.label}</h2>
    <span class="kcol-count">{items.length}</span>
  </div>

  <div class="kcol-cards">
    {#each items as task, index (task.id)}
      {#if overKey === column.status && overIndex === index}<div class="drop-line" aria-hidden="true"></div>{/if}
      {@const due = dueFor(task, today)}
      {@const progress = checklistProgress(task)}
      <article
        class="kcard"
        class:is-blocked={!!task.blocker}
        class:is-dragging={dragId === task.id}
        class:is-done={task.status === "done"}
        draggable="true"
        aria-label={`${task.title}, ${labelOf(column.status)}${task.color ? `, ${colourLabel(task.color)}` : ""}${task.blocker ? `, blocked: ${task.blocker}` : ""}`}
        on:dragstart={(event) => onStartDrag(event, task)}
        on:dragend={onEndDrag}
        on:dragover={(event) => onCardOver(event, column.status, index)}
        on:drop={(event) => onCardDrop(event, column.status)}
      >
        <div class="kcard-top">
          {#if task.color}<span class="kcard-colour" style={`--hue:${colourVar(task.color)};`} aria-hidden="true"></span>{/if}
          <span class="kcard-id">{task.id}</span>
          {#if task.priority === "high" || task.priority === "urgent"}<span class={`kcard-priority is-${task.priority}`}>
              {priorityLabel(task.priority)}
            </span>{/if}
        </div>
        <h3 class="kcard-title">
          <button
            type="button"
            class="kcard-open"
            on:click={() => onOpenTask(task.id)}
            on:keydown={(event) => onCardKey(event, task, column.status)}
          >
            {task.title}
          </button>
        </h3>
        {#if task.blocker}<p class="kcard-blocker">{task.blocker}</p>{/if}
        {#if progress.total || due.text}
          <div class="kcard-foot">
            {#if progress.total}<span class="kcard-check" aria-label={`${progress.done} of ${progress.total} checklist items done`}>
                {progress.done}/{progress.total}
              </span>{/if}
            <span class="kcard-spacer"></span>
            {#if due.text}<time class="kcard-due" class:is-late={due.late}>{due.text}</time>{/if}
          </div>
        {/if}
      </article>
    {:else}
      <p class="kcol-empty">{column.status === "blocked" ? "Nothing blocked" : "Nothing here yet"}</p>
    {/each}
    {#if overKey === column.status && overIndex === items.length}<div class="drop-line" aria-hidden="true"></div>{/if}
  </div>

  {#if canAdd}
    {#if composing}
      <form class="kcompose" on:submit|preventDefault={() => onSubmitDraft(column.status)}>
        <input
          use:focusOnMount
          aria-label={`New task in ${column.label}`}
          placeholder="Task title"
          bind:value={draftTitle}
          on:keydown={(event) => {
            if (event.key === "Escape") onCancelCompose();
          }}
        />
        <div class="kcompose-actions">
          <button type="submit" class="kcompose-add">Add task</button>
          <button type="button" on:click={onCancelCompose}>Cancel</button>
        </div>
      </form>
    {:else}
      <button type="button" class="kadd" on:click={() => onStartCompose(column.status)}>+ Add a task</button>
    {/if}
  {/if}
</div>

<style>
  .kanban {
    display: grid;
    gap: 20px;
    padding-top: 24px;
  }

  .kcol {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;

    min-height: 260px;
    max-height: calc(100vh - 260px);
    padding: 0 16px;
    border-left: 1px solid var(--tz-border);
    scroll-snap-align: start;
    transition: background-color 150ms ease;
  }

  .kcol:first-child {
    padding-left: 0;
    border-left: 0;
  }

  .kcol.is-over {
    background: var(--tz-primary-soft);
  }

  .kcol-head {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 14px 0 12px;
  }

  .kcol-head h2 {
    margin: 0;
    flex: 1;
    min-width: 0;
    font-family: var(--tz-font-display);
    font-size: 1.05rem;
    font-weight: 700;
    font-stretch: 92%;
    color: var(--tz-ink);
  }

  .kcol-count {
    font-size: 14px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--tz-muted);
  }

  .kcol-cards {
    display: grid;
    align-content: start;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    scrollbar-width: none;
  }

  .kcol-empty {
    margin: 12px 0;
    font-size: 13px;
    color: var(--tz-muted);
  }

  .kcard {
    position: relative;
    display: grid;
    gap: 6px;
    padding: 12px 0;
    border-top: 1px solid var(--tz-border);
    color: var(--tz-ink);
    cursor: grab;
    transition: opacity 150ms ease;
  }

  .kcard:first-child {
    border-top: 0;
  }

  .kcard:hover .kcard-title {
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .kcard-open::after {
    content: "";
    position: absolute;
    inset: 0;
  }

  .kcard-open {
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .kcard-open:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 2px;
  }

  .kcard:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 2px;
  }

  .kcard.is-dragging {
    opacity: 0.4;
  }

  .kcard.is-blocked {
    padding-left: 10px;
    border-left: 3px solid var(--tz-urgent);
  }

  .kcard.is-done {
    opacity: 0.6;
  }

  .kcard-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .kcard-id {
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--tz-muted);
  }

  .kcard-priority {
    font-size: 12px;
    font-weight: 600;
  }

  .kcard-priority.is-high {
    color: var(--tz-warning);
  }

  .kcard-priority.is-urgent {
    color: var(--tz-urgent);
  }

  .kcard-title {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    line-height: 1.35;
    overflow-wrap: anywhere;
  }

  .kcard-blocker {
    margin: 0;
    font-size: 13px;
    line-height: 1.4;
    color: var(--tz-muted);
  }

  .kcard-foot {
    display: flex;
    align-items: baseline;
    gap: 8px;
    font-size: 12px;
    color: var(--tz-muted);
  }

  .kcard-spacer {
    flex: 1;
  }

  .kcard-check {
    font-variant-numeric: tabular-nums;
  }

  .kcard-due {
    font-variant-numeric: tabular-nums;
  }

  .kcard-due.is-late {
    color: var(--tz-urgent);
    font-weight: 600;
  }

  .drop-line {
    height: 2px;
    margin: 2px 0;
    background: var(--tz-ink);
  }

  .kadd {
    align-self: flex-start;
    margin: 12px 0 0;
    padding: 6px 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--tz-ink);
    cursor: pointer;
  }

  .kadd:hover {
    background: transparent;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .kcompose {
    display: grid;
    gap: 8px;
    margin-top: 12px;
  }

  .kcompose input {
    padding: 8px 10px;
    border: 1px solid var(--tz-ink);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 15px;
  }

  .kcompose-actions {
    display: flex;
    gap: 8px;
  }

  .kcompose-add {
    background: var(--tz-primary);
    border-color: var(--tz-primary);
    color: var(--tz-on-primary);
    font-weight: 600;
  }

  .kcol::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 3px;
    background: var(--hue, var(--tz-ink));
  }

  .kcol:first-child::before {
    left: 0;
  }

  .kcol-dot {
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    background: var(--hue, var(--tz-muted));
  }

  .kcard-colour {
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    align-self: center;
    background: var(--hue);
  }

  .kadd {
    min-height: 32px;
  }

  .kcol-cards::-webkit-scrollbar {
    display: none;
  }
</style>
