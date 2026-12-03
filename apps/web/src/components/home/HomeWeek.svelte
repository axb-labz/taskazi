<script lang="ts">
  import { addDays, dateOf, daysBetween } from "../../lib/shared/dates";
  import { colourVar } from "../../lib/tasks/task-colour";

  export let columns: {
    key: string;
    tasks: { id: string; title: string; color?: string | null; dueDate?: string }[];
    isLate: boolean;
    isToday: boolean;
  }[] = [];
  export let today = "";
  export let onTaskSelect: (taskId: string) => void = () => {};
  export let onOpenView: (view: "list") => void = () => {};

  const COLUMN_TASK_LIMIT = 4;

  function labelOf(column: { key: string; isLate: boolean }) {
    return column.isLate ? "Late" : dayName(column.key);
  }

  function dateTextOf(column: { key: string; isLate: boolean }) {
    return column.isLate ? "" : dayDate(column.key);
  }

  function dayName(iso: string) {
    if (iso === today) return "Today";
    if (iso === addDays(today, 1)) return "Tomorrow";
    return new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(dateOf(iso));
  }

  function dayDate(iso: string) {
    return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", timeZone: "UTC" }).format(dateOf(iso));
  }

  function lateText(dueDate: string | undefined) {
    const days = dueDate ? daysBetween(dueDate, today) : 0;
    return `${days} ${days === 1 ? "day" : "days"} late`;
  }
</script>

<section class="home-panel" aria-labelledby="week-title">
  <div class="home-panel-head">
    <h2 id="week-title">Late and next seven days</h2>
  </div>
  <ol class="home-week">
    {#each columns as column (column.key)}
      <li class="home-day" class:is-today={column.isToday} class:is-late={column.isLate && column.tasks.length > 0}>
        <div class="home-day-meta">
          <h3>{labelOf(column)}</h3>
          {#if dateTextOf(column)}<span class="home-day-date">{dateTextOf(column)}</span>{/if}
          <p class="home-day-count" class:is-empty={!column.tasks.length}>
            <strong>{column.tasks.length}</strong><span>{column.tasks.length === 1 ? "task" : "tasks"}</span>
          </p>
        </div>
        {#if column.tasks.length}
          <ul class="home-day-tasks">
            {#each column.tasks.slice(0, COLUMN_TASK_LIMIT) as task (task.id)}
              <li>
                <button type="button" class="home-task" on:click={() => onTaskSelect(task.id)}>
                  {#if task.color}<span class="home-colour" style={`--hue:${colourVar(task.color)};`} aria-hidden="true"></span>{/if}<span
                    class="home-task-title"
                  >
                    {task.title}
                  </span>
                  {#if column.isLate}<small>{lateText(task.dueDate)}</small>{/if}
                </button>
              </li>
            {/each}
            {#if column.tasks.length > COLUMN_TASK_LIMIT}
              <li>
                <button type="button" class="home-link" on:click={() => onOpenView("list")}>
                  +{column.tasks.length - COLUMN_TASK_LIMIT} more
                </button>
              </li>
            {/if}
          </ul>
        {:else}
          <p class="home-day-clear">{column.isLate ? "Nothing late" : "Nothing due"}</p>
        {/if}
      </li>
    {/each}
  </ol>
</section>
