<script lang="ts">
  import { taskListSections, type ListFilter } from "../../lib/tasks/task-list";
  import { COLOUR_OPTIONS, colourVar, statusColourVar } from "../../lib/tasks/task-colour";
  import ColourRow from "../ui/ColourRow.svelte";

  export let filter: ListFilter = "all";
  export let colourFilter = "all";
  export let counts: Record<string, number> = {};
  export let total = 0;

  const COLOUR_FILTERS = [
    { key: "all", label: "All colours" },
    ...COLOUR_OPTIONS.map((option) => ({ key: option.key, label: option.label, tone: colourVar(option.key) })),
  ];
</script>

<div class="list-controls">
  <div class="list-filters" role="group" aria-label="Filter by status">
    <button type="button" aria-pressed={filter === "all"} on:click={() => (filter = "all")}>All <span>{total}</span></button>
    {#each taskListSections as section (section.status)}
      <button
        type="button"
        aria-pressed={filter === section.status}
        class:is-empty={counts[section.status] === 0}
        on:click={() => (filter = section.status)}
      >
        <span class="list-dot" style={`--tone:${statusColourVar(section.status)};`} aria-hidden="true"></span>
        {section.label} <span>{counts[section.status]}</span>
      </button>
    {/each}
  </div>

  <div class="list-colours">
    <ColourRow label="Show tasks with colour" value={colourFilter} options={COLOUR_FILTERS} onPick={(key) => (colourFilter = key)} />
  </div>
</div>

<style>
  .list-controls {
    display: grid;
    gap: 20px;
  }

  .list-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 22px;
    border-bottom: 1px solid var(--tz-border);
  }

  .list-filters button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-bottom: -1px;
    padding: 8px 0 10px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    box-shadow: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--tz-muted);
    cursor: pointer;
  }

  .list-filters button:hover {
    background: transparent;
    color: var(--tz-ink);
  }

  .list-filters button span:not(.list-dot) {
    font-variant-numeric: tabular-nums;
  }

  .list-filters button[aria-pressed="true"] {
    color: var(--tz-ink);
    border-bottom-color: var(--tz-ink);
  }

  .list-filters button.is-empty {
    opacity: 0.5;
  }

  .list-dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    background: var(--tone, var(--tz-muted));
  }

  .list-colours {
    margin-top: -8px;
  }

  @media (max-width: 760px) {
    .list-filters {
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .list-filters::-webkit-scrollbar {
      display: none;
    }

    .list-filters button {
      flex: 0 0 auto;
      white-space: nowrap;
    }
  }
</style>
