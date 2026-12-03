<script lang="ts">
  import { timeStampOf } from "../../lib/shared/dates";
  import { historyOf } from "../../lib/tasks/task-history";
  import type { Task } from "../../lib/types";

  export let events: Task["events"] = [];

  $: history = historyOf(events);
</script>

<section class="drawer-history" aria-labelledby="drawer-history-title">
  <h3 id="drawer-history-title">History</h3>
  {#if history.length}
    <ol class="drawer-history-list">
      {#each history as entry, index (index)}
        <li>
          <div class="drawer-history-head">
            <span class="drawer-history-who">{entry.who}</span>
            <span>{entry.label}</span>
            <time datetime={entry.at}>{timeStampOf(entry.at)}</time>
          </div>
          {#if entry.text}<p>{entry.text}</p>{/if}
        </li>
      {/each}
    </ol>
  {:else}
    <p class="muted">Nothing has happened on this card yet.</p>
  {/if}
</section>

<style>
  .drawer-history {
    margin-top: 24px;
  }

  .drawer-history-list {
    display: grid;
    gap: 14px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .drawer-history-list li {
    padding-left: 12px;
    border-left: 2px solid var(--tz-border);
    min-width: 0;
  }

  .drawer-history-head {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 8px;
    font-size: 13px;
    color: var(--tz-muted);
  }

  .drawer-history-who {
    font-weight: 600;
    color: var(--tz-ink);
  }

  .drawer-history-list p {
    margin: 4px 0 0;
    font-size: 14px;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
