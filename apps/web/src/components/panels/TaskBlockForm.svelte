<script lang="ts">
  import type { Task } from "../../lib/types";

  export let task: Task;
  export let onClearBlocker: () => void = () => {};
  export let onMarkBlocked: (reason: string) => Promise<boolean> = async () => false;

  let blockReason = "";

  async function saveBlock() {
    if (await onMarkBlocked(blockReason.trim())) blockReason = "";
  }
</script>

{#if task.blocker}
  <div class="drawer-blocker">
    <strong>Blocked</strong>
    <p>{task.blocker}</p>
    <button type="button" on:click={onClearBlocker}>Clear blocker</button>
  </div>
{:else}
  <form class="drawer-block" on:submit|preventDefault={saveBlock}>
    <label class="drawer-field">
      Mark as blocked<input
        aria-label="Blocker reason"
        required
        maxlength="500"
        bind:value={blockReason}
        placeholder="What is in the way?"
      />
    </label>
    <button type="submit">Mark blocked</button>
  </form>
{/if}

<style>
  .drawer-block,
  .drawer-blocker {
    display: grid;
    gap: 10px;
    margin: 4px 0 24px;
    padding-top: 16px;
    border-top: 1px solid var(--tz-border-soft);
  }

  .drawer-block {
    border-left: 0;
  }

  .drawer-block .drawer-field {
    margin: 0;
  }

  :root .drawer-block .drawer-field input {
    border: 1px solid var(--tz-border-soft);
  }

  .drawer-block button,
  .drawer-blocker button {
    justify-self: start;
  }

  .drawer-blocker p {
    margin: 0;
    line-height: 1.5;
  }
</style>
