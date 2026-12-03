<script lang="ts">
  import type { CanvasHistoryEntry } from "../../lib/types";
  import { timeStampOf } from "../../lib/shared/dates";
  import { whoOf } from "../../lib/tasks/task-history";

  export let entries: CanvasHistoryEntry[] = [];
  export let open = false;
  export let onClose: () => void = () => {};
</script>

{#if open}
  <section class="wb-history" aria-labelledby="wb-history-title" on:pointerdown|stopPropagation>
    <div class="wb-history-head">
      <h2 id="wb-history-title">Whiteboard history</h2>
      <button type="button" aria-label="Close whiteboard history" on:click={onClose}>×</button>
    </div>
    {#if entries.length}
      <ol class="wb-history-list">
        {#each entries as entry, index (index)}
          <li>
            <div class="wb-history-meta">
              <span class="wb-history-who">{whoOf(entry.actor)}</span>
              <time datetime={entry.at}>{timeStampOf(entry.at)}</time>
            </div>
            <p>{entry.text}</p>
          </li>
        {/each}
      </ol>
    {:else}
      <p class="wb-history-empty">Nothing has changed on the whiteboard yet.</p>
    {/if}
  </section>
{/if}

<style>
  .wb-history {
    position: absolute;
    right: 12px;
    bottom: 64px;
    z-index: 2;
    width: min(340px, calc(100% - 24px));
    max-height: min(50vh, 420px);
    overflow: auto;
    padding: 12px 14px;
    border: 1px solid var(--tz-ink);
    background: var(--tz-surface);
  }

  .wb-history-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 10px;
  }

  .wb-history-head h2 {
    margin: 0;
    font-size: 15px;
  }

  .wb-history-head button {
    min-width: 34px;
    height: 34px;
    border: 0;
    background: transparent;
    color: var(--tz-muted);
    font: inherit;
    font-size: 18px;
    cursor: pointer;
  }

  .wb-history-list {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .wb-history-list li {
    min-width: 0;
    padding-left: 10px;
    border-left: 2px solid var(--tz-border);
  }

  .wb-history-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 8px;
    font-size: 12px;
    color: var(--tz-muted);
  }

  .wb-history-who {
    font-weight: 600;
    color: var(--tz-ink);
  }

  .wb-history-list p {
    margin: 2px 0 0;
    font-size: 14px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }

  .wb-history-empty {
    margin: 0;
    color: var(--tz-muted);
    font-size: 14px;
  }

  @media (max-width: 760px) {
    .wb-history {
      right: 8px;
      bottom: calc(132px + env(safe-area-inset-bottom, 0px));
    }
  }
</style>
