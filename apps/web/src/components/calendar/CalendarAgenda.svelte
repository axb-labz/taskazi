<script lang="ts">
  import { addDays, isOnCalendar, shortDate, type CalendarTask } from "../../lib/calendar/calendar-view";

  export let tasks: CalendarTask[] = [];

  export let from = "";
  export let today = "";
  export let onCreateOn: (date: string) => void = () => {};
  export let onTaskSelect: (taskId: string) => void = () => {};

  export let onMove: (taskId: string, date: string) => void = () => {};
  let draggingId = "";
  let overDate = "";

  $: days = withDropDays(agendaGroups(tasks.filter(isOnCalendar), from, today), from, today, draggingId);

  function withDropDays(groups: DayGroup[], start: string, todayIso: string, dragging: string): DayGroup[] {
    if (!dragging || !start) return groups;
    const known = new Map(groups.map((group) => [group.date, group]));
    return Array.from({ length: 28 }, (_, index) => {
      const date = addDays(start, index);
      return known.get(date) ?? { date, tasks: [], isToday: date === todayIso, weekday: weekdayOf(date) };
    });
  }

  type DayGroup = { date: string; tasks: CalendarTask[]; isToday: boolean; weekday: string };

  function agendaGroups(list: CalendarTask[], start: string, todayIso: string): DayGroup[] {
    const groups = new Map<string, CalendarTask[]>();
    for (const task of list) {
      if (!task.dueDate || task.dueDate < start) continue;
      groups.set(task.dueDate, [...(groups.get(task.dueDate) ?? []), task]);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, items]) => ({ date, tasks: items, isToday: date === todayIso, weekday: weekdayOf(date) }));
  }

  function weekdayOf(iso: string) {
    const [year, month, day] = iso.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, day, 12)));
  }

  function dayHeading(cell: { isToday: boolean; weekday: string }) {
    return cell.isToday ? "Today" : cell.weekday;
  }
</script>

<div class="agenda" role="region" aria-label="Agenda, days with something due">
  {#each days as cell (cell.date)}
    <section
      class="agenda-day"
      role="group"
      aria-label={`Day ${shortDate(cell.date)}`}
      class:is-today={cell.isToday}
      class:is-drop-target={overDate === cell.date}
      on:dragover={(event) => {
        if (!draggingId) return;
        event.preventDefault();
        overDate = cell.date;
      }}
      on:dragleave={() => (overDate = "")}
      on:drop={(event) => {
        event.preventDefault();
        const id = event.dataTransfer?.getData("text/plain") || draggingId;
        overDate = "";
        draggingId = "";
        if (id) onMove(id, cell.date);
      }}
    >
      <h2>
        <button
          type="button"
          class="agenda-add"
          aria-label={`Add a task due ${shortDate(cell.date)}`}
          on:click={() => onCreateOn(cell.date)}
        >
          {dayHeading(cell)}<small>{shortDate(cell.date)}</small>
        </button>
      </h2>
      <ul>
        {#each cell.tasks as task (task.id)}
          <li>
            <button
              type="button"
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
              <span class="agenda-title">{task.title}</span>
              {#if task.blocker}<span class="agenda-flag">Blocked</span>{/if}
              <span class="agenda-id">{task.id}</span>
            </button>
          </li>
        {/each}
      </ul>
      {#if !cell.tasks.length}<p class="agenda-drop">Drop a card here</p>{/if}
    </section>
  {:else}
    <p class="gantt-empty">No upcoming tasks.</p>
  {/each}
</div>

<style>
  .agenda {
    display: grid;
    min-width: 0;
    border-top: 2px solid var(--tz-ink);
  }
  .agenda-day {
    display: grid;
    grid-template-columns: 150px minmax(0, 1fr);
    gap: 16px;
    padding: 14px 0;
    border-bottom: 1px solid var(--tz-border);
  }

  .agenda-day.is-drop-target {
    outline: 2px solid var(--tz-ink);
    outline-offset: -2px;
  }
  .agenda-drop {
    margin: 0;
    font-size: 13px;
    color: var(--tz-muted);
  }
  .agenda-day h2 {
    margin: 0;
    font-family: var(--tz-font-display);
    font-size: 1.1rem;
    font-weight: 700;
    font-stretch: 92%;
    color: var(--tz-ink);
  }
  .agenda-day h2 small {
    display: block;
    margin-top: 2px;
    font-family: var(--tz-font);
    font-size: 12px;
    font-weight: 400;
    color: var(--tz-muted);
  }
  .agenda-day.is-today h2 {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 4px;
  }
  .agenda-add {
    display: block;
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    font: inherit;
    text-align: left;
    color: var(--tz-ink);
    cursor: pointer;
  }
  .agenda-add:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .agenda-day ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .agenda-day li button {
    display: flex;
    align-items: baseline;
    gap: 10px;
    width: 100%;
    padding: 8px 0;
    border: 0;
    background: transparent;
    font: inherit;
    font-size: 15px;
    text-align: left;
    color: var(--tz-ink);
    cursor: pointer;
  }
  .agenda-day li button:hover .agenda-title {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .agenda-title {
    font-weight: 600;
  }
  .agenda-flag {
    font-size: 12px;
    font-weight: 600;
    color: var(--tz-urgent);
  }
  .agenda-id {
    margin-left: auto;
    font-size: 11px;
    color: var(--tz-muted);
  }
  .gantt-empty {
    margin: 0;
    padding: 28px 16px;
    font-size: 13px;
    color: var(--tz-muted);
    text-align: center;
  }
  @media (max-width: 640px) {
    .agenda-day {
      grid-template-columns: minmax(0, 1fr);
      gap: 6px;
    }
  }
</style>
