<script lang="ts">
  export let fabOpen = false;
  export let onNewTask: () => void = () => {};
  export let onNewProject: () => void = () => {};
</script>

<div class="quick-create">
  <div class="fab-menu" class:open={fabOpen} aria-hidden={!fabOpen}>
    {#if fabOpen}<button
        type="button"
        aria-label="Create task"
        on:click={() => {
          document.querySelector<HTMLElement>(".floating-add")?.focus();
          onNewTask();
          fabOpen = false;
        }}
      >
        Task
      </button><button
        type="button"
        aria-label="Create project"
        on:click={() => {
          document.querySelector<HTMLElement>(".floating-add")?.focus();
          onNewProject();
          fabOpen = false;
        }}
      >
        Project
      </button>{/if}
  </div>
  <button
    type="button"
    class="floating-add"
    aria-label={fabOpen ? "Close create menu" : "Open create menu"}
    aria-expanded={fabOpen}
    on:click={() => (fabOpen = !fabOpen)}
  >
    {fabOpen ? "×" : "＋"}
  </button>
</div>

<style>
  .quick-create {
    position: fixed;
    right: 22px;
    bottom: 22px;
    z-index: 35;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
  }

  :root .floating-add {
    display: grid;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    background: var(--tz-primary);
    color: var(--tz-on-primary);
    font-size: 26px;
    line-height: 1;
  }

  :root .floating-add:hover {
    background: var(--tz-urgent);
    color: var(--tz-on-urgent);
  }

  .fab-menu {
    display: flex;
    flex-direction: column;
    gap: 6px;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease;
  }

  .fab-menu.open {
    opacity: 1;
    pointer-events: auto;
  }

  :root .fab-menu button {
    min-width: 98px;
    padding: 9px 13px;
    border: 1px solid var(--tz-ink);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font-size: 14px;
    font-weight: 600;
    text-align: left;
  }

  :root .fab-menu button:hover {
    background: var(--tz-surface-muted);
  }

  @media (max-width: 760px) {
    .quick-create {
      right: 16px;
      bottom: calc(76px + env(safe-area-inset-bottom, 0px));
    }
  }
</style>
