<script lang="ts">
  import { columnOf, shortDate, type CalendarTask, type GanttBar } from "../../lib/calendar/calendar-view";
  import type { slotsFor, weekSegments } from "../../lib/calendar/calendar-view";

  type Slots = ReturnType<typeof slotsFor>;
  type Segments = ReturnType<typeof weekSegments>;

  export let bars: GanttBar[] = [];
  export let slots: Slots = [];
  export let segments: Segments = [];
  export let gridStyle = "";

  export let movingId: string | null = null;
  export let onCreateOn: (date: string) => void = () => {};
  export let onOpenTask: (taskId: string) => void = () => {};
  export let onStartDrag: (event: PointerEvent, task: CalendarTask, mode: "move" | "start" | "end") => void = () => {};
  export let onBarKey: (event: KeyboardEvent, bar: GanttBar) => void = () => {};

  const STATUS_WORD: Record<string, string> = {
    planned: "planned",
    progress: "in progress",
    review: "in review",
    blocked: "blocked",
    overdue: "overdue",
    done: "done",
  };
  function barLabel(bar: GanttBar) {
    const task = bar.task;
    const state = STATUS_WORD[bar.tone] ?? bar.tone;
    if (bar.carried || bar.milestone) return `${task.title}, due ${shortDate(task.dueDate ?? "")}, ${state}`;
    if (task.startDate && task.dueDate) return `${task.title}, ${shortDate(task.startDate)} to ${shortDate(task.dueDate)}, ${state}`;
    return `${task.title}, ${state}`;
  }

  function rangeText(task: CalendarTask) {
    return `${shortDate(task.startDate ?? "")} – ${shortDate(task.dueDate ?? "")}`;
  }

  function canResize(task: CalendarTask) {
    return !!task.startDate && !!task.dueDate;
  }

  function barColumns(bar: GanttBar) {
    return `${columnOf(slots, bar.from)} / ${columnOf(slots, bar.from + bar.span - 1) + 1}`;
  }

  function toneClass(tone: string) {
    return `tone-${tone}`;
  }
</script>

<div class="gantt" role="region" aria-label="Task timeline, scroll sideways for more days">
  <div class="gantt-grid" style={gridStyle}>
    <div class="gantt-corner" style="grid-row: 1 / span 2; grid-column: 1;">Task</div>
    {#each segments as segment, segmentIndex (segmentIndex)}
      <div class="gantt-week" style={`grid-row: 1; grid-column: ${segment.col} / span ${segment.span};`}>{segment.label}</div>
    {/each}
    {#each slots as slot, position (position)}
      {#if slot.kind === "day"}
        <button
          type="button"
          class="gantt-day"
          class:is-today={slot.day.isToday}
          class:is-weekend={slot.day.isWeekend}
          class:is-week-start={slot.day.isWeekStart}
          style={`grid-row: 2; grid-column: ${position + 2};`}
          aria-label={`Add a task due ${shortDate(slot.day.date)}`}
          title={`Add a task due ${shortDate(slot.day.date)}`}
          on:click={() => onCreateOn(slot.day.date)}
        >
          <span>{slot.day.weekday.slice(0, 1)}</span>
          <b>{slot.day.dayNumber}</b>
          {#if slot.day.dayNumber === 1 || slot.index === 0}<em>{slot.day.month}</em>{/if}
        </button>
      {:else}
        <div class="gantt-year" style={`grid-row: 1 / -1; grid-column: ${position + 2};`} aria-label={`${slot.year}`}>
          <span>{slot.year}</span>
        </div>
      {/if}
    {/each}

    {#each bars as bar, rowIndex (bar.task.id)}
      {@const row = rowIndex + 3}

      <button
        type="button"
        tabindex="-1"
        aria-hidden="true"
        class="gantt-label gantt-label-button"
        style={`grid-row: ${row}; grid-column: 1;`}
        on:click={() => onOpenTask(bar.task.id)}
      >
        <span class={`gantt-dot ${toneClass(bar.tone)}`} aria-hidden="true"></span>
        <span class="gantt-label-text">{bar.task.title}</span>
        <small>{bar.task.id}</small>
      </button>
      {#each slots as slot, position (position)}
        {#if slot.kind === "day"}
          <div
            class="gantt-cell"
            class:is-today={slot.day.isToday}
            class:is-weekend={slot.day.isWeekend}
            class:is-week-start={slot.day.isWeekStart}
            style={`grid-row: ${row}; grid-column: ${position + 2};`}
          ></div>
        {/if}
      {/each}
      <div
        role="button"
        tabindex="0"
        class={`gantt-bar ${toneClass(bar.tone)}`}
        class:is-milestone={bar.milestone}
        class:is-clipped-start={bar.clippedStart}
        class:is-clipped-end={bar.clippedEnd}
        class:is-moving={movingId === bar.task.id}
        class:is-carried={bar.carried}
        style={`grid-row: ${row}; grid-column: ${barColumns(bar)};`}
        data-task={bar.task.id}
        aria-label={barLabel(bar)}
        title={bar.task.title}
        on:pointerdown={(event) => onStartDrag(event, bar.task, "move")}
        on:click={() => onOpenTask(bar.task.id)}
        on:keydown={(event) => onBarKey(event, bar)}
      >
        {#if canResize(bar.task)}
          <span class="gantt-handle is-start" aria-hidden="true" on:pointerdown={(event) => onStartDrag(event, bar.task, "start")}></span>
        {/if}
        {#if bar.carried}<span class="gantt-carry">← Due {shortDate(bar.task.dueDate ?? "")}</span>{:else if bar.milestone}<span
            class="gantt-diamond"
            aria-hidden="true"
          ></span>{:else if bar.span >= 4}<span class="gantt-bar-text">{rangeText(bar.task)}</span>{/if}
        {#if canResize(bar.task)}
          <span class="gantt-handle is-end" aria-hidden="true" on:pointerdown={(event) => onStartDrag(event, bar.task, "end")}></span>
        {/if}
      </div>
    {/each}
  </div>
  {#if !bars.length}
    <p class="gantt-empty">Nothing with a date falls in these four weeks. Move the timeline, or give a task a start or due date.</p>
  {/if}
</div>

<style>
  .gantt {
    --gantt-label: 260px;
    --gantt-day: 27px;
    --gantt-year: 64px;
    overflow-x: auto;
    scrollbar-width: none;
    border-top: 2px solid var(--tz-ink);
    background: var(--tz-surface);
  }
  .gantt::-webkit-scrollbar {
    display: none;
  }
  .gantt-grid {
    display: grid;
    width: 100%;
  }
  .gantt-corner {
    position: sticky;
    left: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    padding: 0 14px;
    border-right: 1px solid var(--tz-border);
    border-bottom: 1px solid var(--tz-border);
    background: var(--tz-surface);
    font-size: 12px;
    color: var(--tz-muted);
  }
  .gantt-week {
    display: flex;
    align-items: center;
    padding: 0 10px;
    border-bottom: 1px solid var(--tz-border);
    border-left: 1px solid var(--tz-border);
    background: var(--tz-surface-muted);
    font-size: 12px;
    font-weight: 500;
    color: var(--tz-muted);
    white-space: nowrap;
  }
  .gantt-day {
    display: grid;
    justify-items: center;
    align-content: center;
    padding: 6px 0 7px;
    border: 0;
    border-bottom: 1px solid var(--tz-border);
    border-left: 1px solid color-mix(in srgb, var(--tz-border) 45%, transparent);
    background: var(--tz-surface-muted);
    font: inherit;
    font-size: 11px;
    color: var(--tz-muted);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
  }
  .gantt-day:hover {
    background: color-mix(in srgb, var(--tz-primary) 8%, var(--tz-surface-muted));
  }
  .gantt-day b {
    font-weight: 500;
    color: var(--tz-ink);
  }
  .gantt-day em {
    font-style: normal;
    font-size: 11px;
    color: var(--tz-muted);
  }
  .gantt-day.is-today b {
    color: var(--tz-on-primary);
    background: var(--tz-primary);
    border-radius: 999px;
    padding: 0 5px;
  }
  .gantt-day.is-weekend span,
  .gantt-day.is-weekend b {
    opacity: 0.6;
  }
  .gantt-day.is-weekend {
    background: color-mix(in srgb, var(--tz-ink) 3%, var(--tz-surface-muted));
  }
  .gantt-year {
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    border-left: 1px solid var(--tz-border);
    border-right: 1px solid var(--tz-border);
    background: var(--tz-surface-muted);
  }
  .gantt-year span {
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    font: 600 28px/1 var(--tz-font-display);
    letter-spacing: 0.04em;
    color: var(--tz-ink);
  }
  .gantt-label {
    position: sticky;
    left: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 12px;
    border: 0;
    border-right: 1px solid var(--tz-border);
    border-bottom: 1px solid var(--tz-border);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 13px;
    text-align: left;
  }
  .gantt-label-button {
    cursor: pointer;
    min-width: 0;
  }
  .gantt-label-button:hover .gantt-label-text {
    text-decoration: underline;
  }
  .gantt-label-text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .gantt-label small {
    flex: 0 0 auto;
    font: 11px/1.2 var(--tz-font);
    color: var(--tz-muted);
  }
  .gantt-cell {
    border-bottom: 1px solid color-mix(in srgb, var(--tz-border) 60%, transparent);
    border-left: 1px solid color-mix(in srgb, var(--tz-border) 45%, transparent);
  }
  .gantt-cell.is-weekend {
    background: color-mix(in srgb, var(--tz-ink) 3%, transparent);
  }
  .gantt-cell.is-today {
    background: color-mix(in srgb, var(--tz-primary) 7%, transparent);
  }
  .gantt-dot {
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: var(--tone);
  }
  .gantt-bar {
    position: relative;
    z-index: 1;
    align-self: center;
    display: flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    margin: 0 3px;
    padding: 0 10px;
    border-radius: 6px;
    background: var(--bar-bg);
    color: var(--bar-ink);
    border: 1px solid var(--bar-border);
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    cursor: grab;
    user-select: none;
    touch-action: none;
  }
  .gantt-bar.is-moving {
    cursor: grabbing;
    box-shadow: var(--tz-shadow-md);
  }
  .gantt-bar:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 2px;
  }
  .gantt-bar.is-clipped-start {
    border-top-left-radius: 0;
    border-bottom-left-radius: 0;
  }
  .gantt-bar.is-clipped-end {
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
  }
  .gantt-bar-text {
    overflow: hidden;
    text-overflow: ellipsis;
    font-weight: 500;
  }
  .gantt-bar.is-milestone {
    background: transparent;
    border-color: transparent;
    padding: 0 4px;
    overflow: visible;
    color: var(--tz-ink);
    justify-self: start;
  }
  .gantt-diamond {
    width: 12px;
    height: 12px;
    flex: 0 0 auto;
    transform: rotate(45deg);
    border-radius: 2px;
    background: var(--tone);
  }
  .gantt-handle {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 8px;
    cursor: ew-resize;
  }
  .gantt-handle.is-start {
    left: 0;
  }
  .gantt-handle.is-end {
    right: 0;
  }
  .gantt-empty {
    margin: 0;
    padding: 28px 16px;
    font-size: 13px;
    color: var(--tz-muted);
    text-align: center;
  }

  .gantt-carry {
    font-size: 12px;
    font-weight: 500;
    color: var(--tz-urgent);
    white-space: nowrap;
    overflow: visible;
  }
  .gantt-bar.is-carried {
    background: transparent;
    border-color: transparent;
    box-shadow: none;
    padding: 0 2px;
    overflow: visible;
  }

  .gantt-bar.is-milestone .gantt-diamond {
    background: var(--tone);
  }
  @media (max-width: 640px) {
    .gantt {
      --gantt-label: 136px;
      --gantt-day: 26px;
    }
    .gantt-label small {
      display: none;
    }
  }
</style>
