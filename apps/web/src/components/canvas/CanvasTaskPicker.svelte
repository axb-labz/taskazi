<script lang="ts">
  export let style = "";
  export let tasks: { id: string; title: string }[] = [];
  export let onPlace: (taskId: string) => void = () => {};

  let query = "";

  $: matches = (() => {
    const needle = query.trim().toLowerCase();
    return needle ? tasks.filter((task) => task.id.toLowerCase().includes(needle) || task.title.toLowerCase().includes(needle)) : tasks;
  })();
</script>

<div class="wb-task-picker" role="dialog" aria-label="Choose a task" tabindex="-1" {style} on:pointerdown|stopPropagation>
  <strong>Add a task card</strong>
  {#if tasks.length}
    <input type="search" aria-label="Search tasks" placeholder="Search by title or ID" bind:value={query} />
    {#if matches.length}
      <ul>
        {#each matches as task (task.id)}
          <li><button type="button" on:click={() => onPlace(task.id)}><small>{task.id}</small> {task.title}</button></li>
        {/each}
      </ul>
    {:else}
      <p>No task matches “{query.trim()}”.</p>
    {/if}
  {:else}
    <p>No tasks in this project yet.</p>
  {/if}
</div>

<style>
  .wb-task-picker {
    position: absolute;
    display: grid;
    align-items: center;
    gap: 8px;
    width: 260px;
    max-height: 320px;
    padding: 12px;
    border: 1px solid var(--tz-ink);
    border-radius: 0;
    background: var(--tz-surface);
    box-shadow: none;
    align-content: start;
    overflow: auto;
    z-index: 2;
  }

  .wb-task-picker input[type="search"] {
    width: 100%;
    min-height: 36px;
    padding: 0 10px;
    border: 1px solid var(--tz-border);
    border-radius: 0;
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 14px;
  }

  .wb-task-picker input[type="search"]:focus {
    outline: 2px solid var(--tz-focus);
    outline-offset: -1px;
  }

  .wb-task-picker ul {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .wb-task-picker button {
    width: 100%;
    padding: 8px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--tz-ink);
    font: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .wb-task-picker button:hover {
    background: var(--tz-surface-muted);
  }

  .wb-task-picker button:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 1px;
  }

  .wb-task-picker small {
    font-family: ui-monospace, "Fira Mono", monospace;
    color: var(--tz-muted);
  }

  .wb-task-picker p {
    margin: 0;
    font-size: 13px;
    color: var(--tz-muted);
  }
</style>
