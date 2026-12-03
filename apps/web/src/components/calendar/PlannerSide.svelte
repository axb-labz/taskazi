<script lang="ts">
  import type { SidebarSummary } from "../../lib/calendar/calendar-view";

  export let summary: SidebarSummary;
  export let kicker = "";
  export let onTaskSelect: (taskId: string) => void = () => {};

  const LIST_LIMIT = 5;
</script>

<aside class="planner-side" aria-label="Summary">
  <section class="side-pulse" aria-label="Right now">
    <p class="side-kicker">{kicker}</p>
    <div class="pulse-grid">
      <div class:is-alert={summary.overdue > 0}><strong>{summary.overdue}</strong><span>Overdue</span></div>
      <div><strong>{summary.dueSoon}</strong><span>Due in 7 days</span></div>
      <div class:is-alert={summary.blocked > 0}><strong>{summary.blocked}</strong><span>Blocked</span></div>
      <div><strong>{summary.inProgress}</strong><span>In progress</span></div>
    </div>
    <p class="side-foot">{summary.totalActive} active · {summary.completedWeek} completed this week</p>
  </section>
  <section class="side-card" aria-label="Work without dates">
    <h2>No date <span>{summary.unscheduled}</span></h2>
    {#if summary.unscheduledItems.length}
      <ul>
        {#each summary.unscheduledItems.slice(0, LIST_LIMIT) as item (item.id)}
          <li>
            <button type="button" on:click={() => onTaskSelect(item.id)}>
              <span class={`side-dot tone-${item.tone}`} aria-hidden="true"></span><span class="side-title">{item.title}</span><em>
                {item.detail}
              </em>
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="side-clear">Everything has a date.</p>
    {/if}
  </section>
  <section class="side-card" aria-label="Where the work sits">
    <h2>Where the work sits</h2>
    <div class="stack-bar" role="img" aria-label={summary.columns.map((column) => `${column.label} ${column.count}`).join(", ")}>
      {#each summary.columns as column (column.label)}
        {#if column.count}<span class={`stack-seg stage-${column.key}`} style={`flex-grow: ${column.count};`}></span>{/if}
      {/each}
    </div>
    <ul class="stack-legend">
      {#each summary.columns as column (column.label)}
        <li><span class={`stack-dot stage-${column.key}`} aria-hidden="true"></span>{column.label}<b>{column.count}</b></li>
      {/each}
    </ul>
  </section>
</aside>

<style>
  .planner-side {
    display: grid;
    gap: 12px;
    position: sticky;
    top: 72px;
    align-self: start;
  }
  .side-pulse,
  .side-card {
    padding: 16px 0 4px;
    border: 0;
    border-top: 2px solid var(--tz-ink);
    background: transparent;
  }
  .side-kicker {
    margin: 0 0 12px;
    font-size: 13px;
    color: var(--tz-muted);
  }
  .pulse-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px 12px;
  }
  .pulse-grid strong {
    display: block;
    font: 600 26px/1 var(--tz-font-display);
    color: var(--tz-ink);
    font-variant-numeric: tabular-nums;
  }
  .pulse-grid span {
    font-size: 12px;
    color: var(--tz-muted);
  }
  .pulse-grid .is-alert strong {
    color: var(--tz-urgent);
  }
  .side-foot {
    margin: 14px 0 0;
    padding-top: 12px;
    border-top: 1px solid var(--tz-border);
    font-size: 12px;
    color: var(--tz-muted);
    font-variant-numeric: tabular-nums;
  }
  .side-card h2 {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin: 0 0 10px;
    font-size: 14px;
    font-weight: 500;
    color: var(--tz-ink);
  }
  .side-card h2 span {
    font-size: 13px;
    color: var(--tz-muted);
    font-variant-numeric: tabular-nums;
  }
  .side-card ul {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .side-card li button {
    display: grid;
    grid-template-columns: 8px minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px 6px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--tz-ink);
    font: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }
  .side-card li button:hover {
    background: var(--tz-surface-muted);
  }
  .side-title {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .side-card em,
  .side-note {
    font-style: normal;
    font-size: 12px;
    color: var(--tz-muted);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .side-note {
    white-space: normal;
    max-width: 110px;
    text-align: right;
    line-height: 1.3;
  }
  .side-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--tone);
  }
  .side-clear {
    margin: 0;
    font-size: 13px;
    color: var(--tz-muted);
  }
  .side-more {
    margin-top: 8px;
    width: 100%;
    color: var(--tz-muted);
  }
  .stack-bar {
    display: flex;
    gap: 2px;
    height: 10px;
    margin-bottom: 12px;
    border-radius: 999px;
    overflow: hidden;
  }
  .stack-seg {
    flex: 0 0 auto;
    background: var(--tone);
  }
  .stack-legend {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 13px;
    color: var(--tz-muted);
  }
  .stack-legend li {
    display: grid;
    grid-template-columns: 8px 1fr auto;
    align-items: center;
    gap: 8px;
  }
  .stack-legend b {
    font-weight: 500;
    color: var(--tz-ink);
    font-variant-numeric: tabular-nums;
  }
  .stack-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--tone);
  }
  @media (max-width: 1100px) {
    .planner-side {
      position: static;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    }
  }
</style>
