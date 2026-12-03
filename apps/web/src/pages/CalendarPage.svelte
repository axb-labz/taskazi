<script lang="ts">
  import PlannerSide from "../components/calendar/PlannerSide.svelte";
  import CalendarTimeline from "../components/calendar/CalendarTimeline.svelte";
  import CalendarMonth from "../components/calendar/CalendarMonth.svelte";
  import CalendarAgenda from "../components/calendar/CalendarAgenda.svelte";
  import "../styles/pages/calendar.css";
  import { addDays, clock } from "../lib/shared/dates";
  import { onDestroy, tick } from "svelte";
  import {
    daysBetween,
    describeReschedule,
    ganttRange,
    ganttRows,
    isOnCalendar,
    keyToReschedule,
    reschedule,
    rescheduleToDay,
    shortDate,
    sidebarSummary,
    slotsFor,
    weekSegments,
    weekStartOf,
    type CalendarTask,
    type GanttBar,
    type Reschedule,
  } from "../lib/calendar/calendar-view";

  export let projectName = "";
  export let tasks: CalendarTask[] = [];
  export let onTaskSelect: (taskId: string) => void = () => {};
  export let onSchedule: (taskId: string, patch: Reschedule) => void = () => {};
  export let onCreateOn: (date: string) => void = () => {};

  const LIST_LIMIT = 5;
  const WEEKS = 4;

  type Drag = { taskId: string; mode: "move" | "start" | "end"; startX: number; dayPx: number; days: number; moved: boolean };

  let weekOffset = 0;

  function moveToDay(taskId: string, date: string) {
    const task = tasks.find((item) => item.id === taskId);
    const patch = task ? rescheduleToDay(task, date) : null;
    if (task && patch) onSchedule(task.id, patch);
  }

  $: today = $clock;
  let drag: Drag | null = null;
  let suppressClick = false;

  let announcement = "";

  type CalendarMode = "month" | "timeline" | "agenda";
  let mode: CalendarMode = "month";
  const MODES: { value: CalendarMode; label: string }[] = [
    { value: "month", label: "Month" },
    { value: "timeline", label: "Timeline" },
    { value: "agenda", label: "Agenda" },
  ];

  $: dayCells = range.days.map((day) => ({ day, tasks: tasks.filter((task) => task.dueDate === day.date && isOnCalendar(task)) }));

  function longToday(iso: string) {
    const [year, month, day] = iso.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(year, month - 1, day, 12)),
    );
  }

  $: range = ganttRange(today, weekOffset, WEEKS);
  $: shownTasks =
    drag && drag.days !== 0
      ? tasks.map((task) => (task.id === drag?.taskId ? { ...task, ...(reschedule(task, drag.mode, drag.days) ?? {}) } : task))
      : tasks;
  $: bars = ganttRows(shownTasks, range, today);
  $: summary = sidebarSummary(tasks, today);
  $: slots = slotsFor(range.days);
  $: segments = weekSegments(slots);
  $: rowCount = Math.max(bars.length, 1);

  $: gridStyle = `grid-template-columns: var(--gantt-label) ${slots.map((slot) => (slot.kind === "year" ? "var(--gantt-year)" : "minmax(var(--gantt-day), 1fr)")).join(" ")}; grid-template-rows: 40px 52px repeat(${rowCount}, 40px); min-width: calc(var(--gantt-label) + ${range.days.length} * var(--gantt-day) + ${slots.length - range.days.length} * var(--gantt-year));`;

  $: rangeLabel = `The week of ${shortDate(range.start)} – ${shortDate(addDays(range.start, 6))}`;

  function startDrag(event: PointerEvent, task: CalendarTask, mode: "move" | "start" | "end") {
    if (event.button !== 0) return;
    const grid = (event.currentTarget as HTMLElement).closest(".gantt-grid");
    const cell = grid?.querySelector(".gantt-cell") as HTMLElement | null;
    drag = { taskId: task.id, mode, startX: event.clientX, dayPx: cell?.getBoundingClientRect().width ?? 28, days: 0, moved: false };
    event.preventDefault();
    event.stopPropagation();
    suppressClick = false;
    window.addEventListener("pointermove", onDragMove);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", cancelDrag);
  }

  function stopDrag() {
    window.removeEventListener("pointermove", onDragMove);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", cancelDrag);
  }

  function cancelDrag() {
    stopDrag();
    drag = null;
  }

  onDestroy(stopDrag);

  function onDragMove(event: PointerEvent) {
    if (!drag) return;
    const days = Math.round((event.clientX - drag.startX) / drag.dayPx);
    drag = { ...drag, days, moved: drag.moved || days !== 0 };
  }

  function endDrag() {
    stopDrag();
    const finished = drag;
    drag = null;
    if (!finished || !finished.moved) return;
    suppressClick = true;
    const task = tasks.find((entry) => entry.id === finished.taskId);
    const patch = task ? reschedule(task, finished.mode, finished.days) : null;
    if (task && patch) onSchedule(task.id, patch);
  }

  function openTask(taskId: string) {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    onTaskSelect(taskId);
  }

  let pendingFocus: string | null = null;
  $: focusPending(tasks, range);
  function focusPending(_tasks: CalendarTask[], _range: unknown) {
    if (!pendingFocus) return;
    const element = document.querySelector<HTMLElement>(`[data-task="${pendingFocus}"]`);
    if (element) {
      element.focus();
      pendingFocus = null;
    }
  }

  function onBarKey(event: KeyboardEvent, bar: GanttBar) {
    const target = event.target as HTMLElement;
    if (target.matches("input, textarea, select") || target.isContentEditable) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onTaskSelect(bar.task.id);
      return;
    }
    const change = keyToReschedule(event.key, { shift: event.shiftKey, mod: event.ctrlKey || event.metaKey, alt: event.altKey });
    if (!change) return;
    event.preventDefault();
    const patch = reschedule(bar.task, change.mode, change.days);
    if (!patch) return;
    announcement = describeReschedule(bar.task, patch);

    const landing = patch.startDate ?? patch.dueDate ?? bar.task.dueDate ?? today;
    if (landing < range.start || landing > range.end) weekOffset = Math.floor(daysBetween(weekStartOf(today), landing) / 7) - 1;
    pendingFocus = bar.task.id;
    window.setTimeout(() => (pendingFocus = null), 1500);
    onSchedule(bar.task.id, patch);
    const element = event.currentTarget as HTMLElement;
    void tick().then(() => {
      if (element.isConnected && document.activeElement !== element) element.focus();
    });
  }
</script>

<section class="planner" aria-label="Calendar planner">
  <div class="planner-head">
    <div>
      <span class="planner-eyebrow">{projectName || "Project"}</span>
      <h1>Project calendar</h1>
      <p>{rangeLabel}</p>
    </div>
    <div class="planner-nav" role="group" aria-label="Move the timeline">
      <button type="button" on:click={() => (weekOffset -= 1)} aria-label="Show earlier weeks">Earlier</button>
      <button type="button" on:click={() => (weekOffset = 0)} disabled={weekOffset === 0}>Today</button>
      <button type="button" on:click={() => (weekOffset += 1)} aria-label="Show later weeks">Later</button>
      <select class="planner-view" aria-label="Calendar view" bind:value={mode}>
        {#each MODES as option (option.value)}<option value={option.value}>{option.label}</option>{/each}
      </select>
    </div>
  </div>

  <div class="planner-main">
    <p class="planner-sr" role="status" aria-live="polite">{announcement}</p>
    {#if mode === "timeline"}
      <CalendarTimeline
        {bars}
        {slots}
        {segments}
        {gridStyle}
        movingId={drag?.taskId ?? null}
        {onCreateOn}
        onOpenTask={openTask}
        onStartDrag={startDrag}
        {onBarKey}
      />
    {:else if mode === "month"}
      <CalendarMonth cells={dayCells} {onCreateOn} {onTaskSelect} onMove={moveToDay} onShowAgenda={() => (mode = "agenda")} />
    {:else}
      <CalendarAgenda {tasks} from={range.start} {today} {onCreateOn} {onTaskSelect} onMove={moveToDay} />
    {/if}
  </div>

  <PlannerSide {summary} kicker={longToday(today)} {onTaskSelect} />
</section>

<style>
  .planner {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 300px;
    gap: 24px;
    align-items: start;
    padding-top: 24px;

    padding-bottom: 56px;
  }
  .planner-head {
    grid-column: 1 / -1;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 16px;
    flex-wrap: wrap;
  }
  .planner-head h1 {
    margin: 6px 0 10px;
    font-family: var(--tz-font-display);
    font-size: clamp(2.25rem, 4.2vw, 3.25rem);
    font-weight: 800;
    font-stretch: 84%;
    line-height: 0.98;
    letter-spacing: -0.03em;
    color: var(--tz-ink);
  }
  .planner-head p {
    margin: 0;
    font-size: 14px;
    color: var(--tz-muted);
    font-variant-numeric: tabular-nums;
  }
  .planner-eyebrow {
    display: block;
    font-size: 13px;
    color: var(--tz-muted);
  }
  .planner-nav button {
    min-height: 34px;
    padding: 0 12px;
    border: 1px solid var(--tz-border);
    border-radius: 8px;
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .planner-nav {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .planner-nav button:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .planner-nav button:hover:not(:disabled) {
    border-color: color-mix(in srgb, var(--tz-ink) 30%, var(--tz-border));
  }
  .planner-view {
    height: 38px;
    padding: 0 10px;
    border: 1px solid var(--tz-border);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-weight: 600;
  }

  .planner-sr {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    border: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .planner-main {
    min-width: 0;
  }
  @media (max-width: 1100px) {
    .planner {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
