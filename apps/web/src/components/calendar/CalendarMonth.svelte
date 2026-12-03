<script lang="ts">
  import { shortDate, type CalendarTask, type ganttRange } from "../../lib/calendar/calendar-view";
  import { colourVar } from "../../lib/tasks/task-colour";

  type Day = ReturnType<typeof ganttRange>["days"][number];

  export let cells: { day: Day; tasks: CalendarTask[] }[] = [];
  export let onCreateOn: (date: string) => void = () => {};
  export let onTaskSelect: (taskId: string) => void = () => {};

  export let onShowAgenda: () => void = () => {};

  export let onMove: (taskId: string, date: string) => void = () => {};
  let draggingId = "";
  let overDate = "";
</script>

<div class="month" role="region" aria-label="Month view, four weeks">
  <div class="month-weekdays" aria-hidden="true">
    {#each ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as name (name)}<span>{name}</span>{/each}
  </div>
  <div class="month-grid">
    {#each cells as cell (cell.day.date)}
      <div
        class="month-day"
        role="group"
        aria-label={`Day ${shortDate(cell.day.date)}`}
        class:is-today={cell.day.isToday}
        class:is-weekend={cell.day.isWeekend}
        class:is-drop-target={overDate === cell.day.date}
        on:dragover={(event) => {
          if (!draggingId) return;
          event.preventDefault();
          overDate = cell.day.date;
        }}
        on:dragleave={() => (overDate = "")}
        on:drop={(event) => {
          event.preventDefault();
          const id = event.dataTransfer?.getData("text/plain") || draggingId;
          overDate = "";
          draggingId = "";
          if (id) onMove(id, cell.day.date);
        }}
      >
        <button
          type="button"
          class="month-day-head"
          aria-label={`Add a task due ${shortDate(cell.day.date)}`}
          on:click={() => onCreateOn(cell.day.date)}
        >
          <b>{cell.day.dayNumber}</b>{#if cell.day.dayNumber === 1 || cell.day.isToday}<span>{cell.day.month}</span>{/if}
        </button>
        {#each cell.tasks.slice(0, 3) as task (task.id)}
          <button
            type="button"
            class="month-task"
            class:is-blocked={!!task.blocker}
            class:is-done={task.status === "done"}
            class:has-colour={!!task.color}
            style={task.color ? `--task-hue:${colourVar(task.color)};` : undefined}
            title={task.title}
            draggable="true"
            on:dragstart={(event) => {
              draggingId = task.id;
              if (event.dataTransfer) {
                event.dataTransfer.setData("text/plain", task.id);
                event.dataTransfer.effectAllowed = "move";
              }
            }}
            on:dragend={() => {
              draggingId = "";
              overDate = "";
            }}
            on:click={() => onTaskSelect(task.id)}
          >
            {task.title}
          </button>
        {/each}
        {#if cell.tasks.length > 3}<button type="button" class="month-more" on:click={onShowAgenda}>
            +{cell.tasks.length - 3} more
          </button>{/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .month {
    min-width: 0;
    overflow-x: auto;

    padding-bottom: 24px;
    scrollbar-width: none;
  }
  .month::-webkit-scrollbar {
    display: none;
  }
  .month-weekdays,
  .month-grid {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    min-width: 640px;
  }
  .month-weekdays {
    border-top: 2px solid var(--tz-ink);
    font-size: 12px;
    font-weight: 600;
    color: var(--tz-muted);
  }
  .month-weekdays span {
    padding: 8px 10px;
  }
  .month-grid {
    border-left: 1px solid var(--tz-border);
  }
  .month-day {
    display: grid;
    align-content: start;
    gap: 6px;
    min-height: 150px;
    padding: 8px 10px;
    border-right: 1px solid var(--tz-border);
    border-bottom: 1px solid var(--tz-border);
    background: var(--tz-surface);
    min-width: 0;
  }
  .month-day.is-weekend {
    background: var(--tz-surface-muted);
  }
  .month-day.is-today {
    border-top: 3px solid var(--tz-ink);
  }

  .month-day-head {
    display: flex;
    align-items: baseline;
    gap: 6px;
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    font: inherit;
    font-size: 12px;
    text-align: left;
    color: var(--tz-muted);
    cursor: pointer;
  }
  .month-day-head:hover b {
    text-decoration: underline;
    text-underline-offset: 4px;
  }
  .month-day-head b {
    font-family: var(--tz-font-display);
    font-size: 1.25rem;
    font-weight: 800;
    color: var(--tz-ink);
  }
  .month-task {
    display: block;
    width: 100%;
    padding: 5px 7px;
    border: 1px solid var(--tz-border);
    background: var(--tz-surface);
    font: inherit;
    font-size: 12px;
    text-align: left;
    color: var(--tz-ink);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    cursor: pointer;
  }
  .month-task:hover {
    border-color: var(--tz-ink);
  }

  .month-day.is-drop-target {
    outline: 2px solid var(--tz-ink);
    outline-offset: -2px;
  }

  .month-task.has-colour {
    border: 2px solid var(--task-hue);
  }
  .month-task.is-blocked.has-colour {
    border-left: 3px solid var(--tz-urgent);
  }
  .month-task.is-blocked {
    border-left: 3px solid var(--tz-urgent);
  }
  .month-task.is-done {
    color: var(--tz-muted);
  }
  .month-more {
    justify-self: start;
    min-height: 32px;
    padding: 0 6px;
    border: 0;
    background: transparent;
    color: var(--tz-muted);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }
  .month-more:hover {
    color: var(--tz-ink);
  }
</style>
