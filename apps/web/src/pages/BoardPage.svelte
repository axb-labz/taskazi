<script lang="ts">
  import { clock } from "../lib/shared/dates";
  import { boardColumnOf, taskListSections, type BoardColumn } from "../lib/tasks/task-list";
  import { COLOUR_OPTIONS, colourVar, filterByColour } from "../lib/tasks/task-colour";
  import ColourRow from "../components/ui/ColourRow.svelte";
  import BoardLane from "../components/board/BoardLane.svelte";
  import type { BoardCard } from "../lib/tasks/board-card";
  import { boardSummary } from "../lib/tasks/board-summary";

  type Card = BoardCard;

  export let projectName = "";
  export let tasks: Card[] = [];
  export let onOpenTask: (taskId: string) => void = () => {};

  export let onDrop: (taskId: string, status: string, ordered: string[]) => void = () => {};
  export let onCreate: (title: string, status: string) => void = () => {};
  export let onBlock: (taskId: string) => void = () => {};

  const COLUMNS = taskListSections;
  const CAN_ADD: BoardColumn[] = ["inbox", "ready", "in_progress", "review", "done"];

  let dragId = "";
  let overKey = "";
  let overIndex = -1;
  let composing: BoardColumn | "" = "";
  let draftTitle = "";

  let colourFilter = "all";
  const COLOUR_FILTERS = [
    { key: "all", label: "All colours" },
    ...COLOUR_OPTIONS.map((option) => ({ key: option.key, label: option.label, tone: colourVar(option.key) })),
  ];

  $: today = $clock;
  $: visible = filterByColour(tasks, colourFilter);
  $: byColumn = Object.fromEntries(
    COLUMNS.map((column) => [column.status, visible.filter((task) => boardColumnOf(task) === column.status)]),
  ) as Record<BoardColumn, Card[]>;

  $: summary = boardSummary(tasks);

  function labelOf(status: BoardColumn) {
    return COLUMNS.find((column) => column.status === status)?.label ?? status;
  }

  function startDrag(event: DragEvent, task: Card) {
    dragId = task.id;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", task.id);
    }
  }

  function endDrag() {
    dragId = "";
    overKey = "";
    overIndex = -1;
  }

  function onColumnOver(event: DragEvent, status: BoardColumn, count: number) {
    if (!dragId) return;
    event.preventDefault();
    overKey = status;
    overIndex = count;
  }

  function onCardOver(event: DragEvent, status: BoardColumn, index: number) {
    if (!dragId) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    overKey = status;
    overIndex = index + (event.clientY > rect.top + rect.height / 2 ? 1 : 0);
  }

  function onColumnLeave(event: DragEvent, status: BoardColumn) {
    const next = event.relatedTarget as Node | null;
    if (next && (event.currentTarget as HTMLElement).contains(next)) return;
    if (overKey === status) {
      overKey = "";
      overIndex = -1;
    }
  }

  function fullColumn(status: BoardColumn): string[] {
    return tasks.filter((task) => boardColumnOf(task) === status).map((task) => task.id);
  }

  function orderAfterDrop(status: BoardColumn, taskId: string, at: number) {
    const current = byColumn[status].map((task) => task.id);
    const visibleWithout = current.filter((id) => id !== taskId);
    let index = at;
    const originalIndex = current.indexOf(taskId);
    if (originalIndex >= 0 && originalIndex < index) index -= 1;
    const full = fullColumn(status).filter((id) => id !== taskId);
    const insertAt =
      index < visibleWithout.length
        ? full.indexOf(visibleWithout[index])
        : visibleWithout.length
          ? full.indexOf(visibleWithout[visibleWithout.length - 1]) + 1
          : full.length;
    return [...full.slice(0, insertAt), taskId, ...full.slice(insertAt)];
  }

  function drop(status: BoardColumn) {
    const taskId = dragId;
    const at = overKey === status && overIndex >= 0 ? overIndex : byColumn[status].length;
    endDrag();
    if (!taskId) return;
    if (status === "blocked") {
      onBlock(taskId);
      return;
    }
    onDrop(taskId, status, orderAfterDrop(status, taskId, at));
  }

  function onColumnDrop(event: DragEvent, status: BoardColumn) {
    if (!dragId) return;
    event.preventDefault();
    drop(status);
  }

  function onCardDrop(event: DragEvent, status: BoardColumn) {
    if (!dragId) return;
    event.preventDefault();
    event.stopPropagation();
    drop(status);
  }

  function cardKey(event: KeyboardEvent, task: Card, status: BoardColumn) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenTask(task.id);
      return;
    }
    if (event.shiftKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      event.preventDefault();

      const visible = byColumn[status].map((entry) => entry.id);
      const from = visible.indexOf(task.id);
      const to = from + (event.key === "ArrowUp" ? -1 : 1);
      if (from < 0 || to < 0 || to >= visible.length) return;
      const full = fullColumn(status).filter((id) => id !== task.id);
      const anchor = full.indexOf(visible[to]);
      const insertAt = event.key === "ArrowUp" ? anchor : anchor + 1;
      onDrop(task.id, status, [...full.slice(0, insertAt), task.id, ...full.slice(insertAt)]);
      return;
    }
    if (!event.shiftKey || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const step = event.key === "ArrowLeft" ? -1 : 1;
    let index = COLUMNS.findIndex((column) => column.status === status) + step;
    while (index >= 0 && index < COLUMNS.length && COLUMNS[index].status === "blocked") index += step;
    if (index < 0 || index >= COLUMNS.length) return;
    const target = COLUMNS[index].status;
    onDrop(task.id, target, [...fullColumn(target), task.id]);
  }

  function startCompose(status: BoardColumn) {
    composing = status;
    draftTitle = "";
  }

  function submitDraft(status: BoardColumn) {
    const title = draftTitle.trim();
    if (!title) return;
    onCreate(title, status);
    draftTitle = "";
  }

  function cancelCompose() {
    composing = "";
    draftTitle = "";
  }
</script>

<section class="kanban" aria-label="Board">
  <div class="kanban-head">
    <div>
      <span class="kanban-eyebrow">{projectName || "Project"}</span>
      <h1>Project board</h1>
      <p>{summary}</p>
    </div>
  </div>

  <div class="kanban-filter">
    <ColourRow label="Show tasks with colour" value={colourFilter} options={COLOUR_FILTERS} onPick={(key) => (colourFilter = key)} />
  </div>

  <div class="kanban-lanes">
    {#each COLUMNS as column (column.status)}
      <BoardLane
        {column}
        items={byColumn[column.status]}
        {today}
        {overKey}
        {overIndex}
        {dragId}
        composing={composing === column.status}
        canAdd={CAN_ADD.includes(column.status)}
        bind:draftTitle
        {labelOf}
        {onColumnOver}
        {onColumnLeave}
        {onColumnDrop}
        {onCardOver}
        {onCardDrop}
        onStartDrag={startDrag}
        onEndDrag={endDrag}
        onCardKey={cardKey}
        {onOpenTask}
        onStartCompose={startCompose}
        onSubmitDraft={submitDraft}
        onCancelCompose={cancelCompose}
      />
    {/each}
  </div>
</section>

<style>
  .kanban {
    padding-top: 16px;
  }

  .kanban-eyebrow {
    display: block;
    font-size: 13px;
    color: var(--tz-muted);
  }

  .kanban-head h1 {
    margin: 6px 0 10px;
    font-family: var(--tz-font-display);
    font-size: clamp(1.9rem, 3.4vw, 2.6rem);
    font-weight: 800;
    font-stretch: 84%;
    line-height: 0.98;
    letter-spacing: -0.03em;
    color: var(--tz-ink);
  }

  .kanban-head p {
    margin: 0;
    font-size: 14px;
    color: var(--tz-muted);
  }

  .kanban-lanes {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(230px, 1fr);
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
    padding-bottom: 12px;
    border-top: 2px solid var(--tz-ink);
  }

  .kanban-lanes::-webkit-scrollbar {
    display: none;
  }

  @media (min-width: 1200px) {
    .kanban-lanes {
      grid-auto-columns: minmax(0, 1fr);
    }
  }

  .kanban-filter {
    margin: 14px 0;
  }
</style>
