<script lang="ts">
  import { countByColumn, filterByColumn, sortTasks, type ListFilter, type ListSort, type TaskListTask } from "../lib/tasks/task-list";
  import { filterByColour } from "../lib/tasks/task-colour";
  import ListFilters from "../components/list/ListFilters.svelte";
  import ListTable from "../components/list/ListTable.svelte";
  import { boardSummary } from "../lib/tasks/board-summary";

  export let projectName = "";
  export let tasks: TaskListTask[] = [];
  export let onOpenTask: (taskId: string) => void = () => {};

  let filter: ListFilter = "all";
  let colourFilter = "all";
  let sort: ListSort = { key: "due", dir: "asc" };

  $: counts = countByColumn(tasks);

  $: summary = boardSummary(tasks);
  $: rows = sortTasks(filterByColour(filterByColumn(tasks, filter), colourFilter), sort);
</script>

<section class="list-page" aria-label="Task list">
  <div class="list-head">
    <div>
      <span class="list-eyebrow">{projectName || "Project"}</span>
      <h1>Project list</h1>
      <p>{summary}</p>
    </div>
  </div>

  <ListFilters bind:filter bind:colourFilter {counts} total={tasks.length} />
  <ListTable {rows} bind:sort {onOpenTask} />
</section>

<style>
  .list-page {
    display: grid;
    gap: 20px;
    padding-top: 24px;
  }

  .list-eyebrow {
    display: block;
    font-size: 13px;
    color: var(--tz-muted);
  }

  .list-head h1 {
    margin: 6px 0 10px;
    font-family: var(--tz-font-display);
    font-size: clamp(2.25rem, 4.2vw, 3.25rem);
    font-weight: 800;
    font-stretch: 84%;
    line-height: 0.98;
    letter-spacing: -0.03em;
    color: var(--tz-ink);
  }

  .list-head p {
    margin: 0;
    font-size: 14px;
    color: var(--tz-muted);
  }
</style>
