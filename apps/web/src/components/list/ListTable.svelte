<script lang="ts">
  import { clock } from "../../lib/shared/dates";
  import {
    boardColumnOf,
    dueText,
    shortDate,
    taskListSections,
    type ListSort,
    type ListSortKey,
    type TaskListTask,
  } from "../../lib/tasks/task-list";
  import { colourVar, statusColourVar } from "../../lib/tasks/task-colour";

  export let rows: TaskListTask[] = [];
  export let sort: ListSort = { key: "due", dir: "asc" };
  export let onOpenTask: (taskId: string) => void = () => {};

  const sortable: { key: ListSortKey; label: string }[] = [
    { key: "title", label: "Task" },
    { key: "status", label: "Status" },
    { key: "priority", label: "Priority" },
    { key: "start", label: "Start" },
    { key: "due", label: "Due" },
  ];

  $: today = $clock;

  function setSort(key: ListSortKey) {
    sort = sort.key === key ? { key, dir: sort.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" };
  }

  function ariaSort(current: ListSort, key: ListSortKey): "ascending" | "descending" | "none" {
    if (current.key !== key) return "none";
    return current.dir === "asc" ? "ascending" : "descending";
  }

  function statusHueOf(task: TaskListTask) {
    return `--tone:${statusColourVar(boardColumnOf(task))};`;
  }
</script>

<div class="list-scroll" role="region" aria-label="Tasks, scroll sideways on small screens">
  <table class="task-table">
    <thead>
      <tr>
        {#each sortable as column (column.key)}
          <th scope="col" class={`col-${column.key}`} aria-sort={ariaSort(sort, column.key)}>
            <button type="button" on:click={() => setSort(column.key)}>
              {column.label}
              <span class="sort-mark" aria-hidden="true">{sort.key === column.key ? (sort.dir === "asc" ? "↑" : "↓") : ""}</span>
            </button>
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each rows as task (task.id)}
        {@const due =
          task.status === "done" || task.status === "discarded"
            ? { text: task.dueDate ? shortDate(task.dueDate) : "No due date", late: false }
            : dueText(task.dueDate, today)}
        <tr class:is-done={task.status === "done"} class:is-discarded={task.status === "discarded"}>
          <td class="col-title">
            {#if task.color}<span class="list-colour" style={`--hue:${colourVar(task.color)};`} aria-hidden="true"></span>{/if}
            <button type="button" class="task-title" on:click={() => onOpenTask(task.id)}>{task.title}</button>
            <span class="task-id">{task.id}</span>
          </td>
          <td class="col-status">
            <span class="status-cell">
              <span class="list-dot" style={statusHueOf(task)} aria-hidden="true"></span>{taskListSections.find(
                (section) => section.status === boardColumnOf(task),
              )?.label}
            </span>
            {#if task.blocker}<span class="blocker-reason">{task.blocker}</span>{/if}
          </td>
          <td class="col-priority"><span class={`priority-text priority-${task.priority}`}>{task.priority}</span></td>
          <td class="col-start">{task.startDate ? shortDate(task.startDate) : "–"}</td>
          <td class="col-due" class:is-late={due.late}>{due.text}</td>
        </tr>
      {:else}
        <tr><td class="list-empty" colspan="5">No tasks in this view.</td></tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .list-scroll {
    overflow-x: auto;
    scrollbar-width: none;
  }

  .list-scroll::-webkit-scrollbar {
    display: none;
  }

  .task-table {
    width: 100%;
    min-width: 720px;
    border-collapse: collapse;
    font-size: 14px;
  }

  .task-table td {
    padding: 14px 16px 14px 0;
    border-bottom: 1px solid var(--tz-border);
    vertical-align: top;
    text-align: left;
    color: var(--tz-ink);
  }

  .task-table thead th {
    padding: 0 16px 10px 0;
    border-bottom: 2px solid var(--tz-ink);
    text-align: left;
    font-size: 12px;
    font-weight: 600;
    color: var(--tz-muted);
  }

  .task-table thead th button {
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    font: inherit;
    color: inherit;
    cursor: pointer;
  }

  .task-table thead th[aria-sort="ascending"],
  .task-table thead th[aria-sort="descending"] {
    color: var(--tz-ink);
  }

  .sort-mark {
    margin-left: 2px;
  }

  .col-title {
    width: 38%;
  }

  .col-status {
    width: 22%;
  }

  .col-priority {
    width: 12%;
  }

  .col-start {
    width: 12%;
  }

  .col-due {
    width: 16%;
  }

  .task-title {
    padding: 0;
    border: 0;
    background: transparent;
    box-shadow: none;
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    text-align: left;
    color: var(--tz-ink);
    cursor: pointer;
  }

  .task-title:hover {
    background: transparent;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .task-id {
    display: block;
    margin-top: 4px;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--tz-muted);
  }

  .status-cell {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-weight: 500;
  }

  .blocker-reason {
    display: block;
    margin-top: 4px;
    font-size: 13px;
    color: var(--tz-muted);
  }

  .list-dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    background: var(--tone, var(--tz-muted));
  }

  .priority-text {
    font-size: 13px;
    font-weight: 500;
    text-transform: capitalize;
  }

  .priority-high {
    color: var(--tz-warning);
    font-weight: 600;
  }

  .priority-urgent {
    color: var(--tz-urgent);
    font-weight: 600;
  }

  .col-due {
    font-variant-numeric: tabular-nums;
  }

  .col-due.is-late {
    color: var(--tz-urgent);
    font-weight: 600;
  }

  .is-done td {
    color: var(--tz-muted);
  }

  .is-done .task-title {
    color: var(--tz-muted);
  }

  .is-discarded td {
    color: var(--tz-muted);
    opacity: 0.6;
  }

  .list-empty {
    padding: 24px 0;
    text-align: left;
    color: var(--tz-muted);
  }

  .list-colour {
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 8px;
    vertical-align: middle;
    background: var(--hue);
  }

  @media (max-width: 760px) {
    .list-scroll {
      overflow: visible;
    }

    .task-table {
      min-width: 0;
      display: block;
    }

    .task-table thead {
      display: block;
      margin-bottom: 4px;
    }

    .task-table thead tr {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 18px;
      padding-bottom: 10px;
      border-bottom: 2px solid var(--tz-ink);
    }

    .task-table thead th {
      width: auto !important;
      padding: 0;
      border: 0;
    }

    .task-table tbody {
      display: block;
    }

    .task-table tbody tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      column-gap: 16px;
      padding: 14px 0;
      border-bottom: 1px solid var(--tz-border);
    }

    .task-table td {
      display: block;
      width: auto !important;
      padding: 0;
      border: 0;
    }

    .col-title {
      grid-column: 1 / -1;
      grid-row: 1;
    }

    .col-status {
      grid-column: 1;
      grid-row: 2;
      margin-top: 8px;
    }

    .col-due {
      grid-column: 2;
      grid-row: 2;
      margin-top: 8px;
      text-align: right;
    }

    .col-priority {
      grid-column: 1;
      grid-row: 3;
      margin-top: 6px;
    }

    .col-start {
      grid-column: 2;
      grid-row: 3;
      margin-top: 6px;
      text-align: right;
      font-size: 13px;
      color: var(--tz-muted);
    }

    .list-empty {
      display: block;
    }
  }

  .task-title,
  .task-table thead th button {
    min-height: 32px;
    display: inline-flex;
    align-items: center;
  }
</style>
