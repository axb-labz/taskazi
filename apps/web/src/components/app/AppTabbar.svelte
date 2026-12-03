<script lang="ts">
  import NavIcon from "../ui/NavIcon.svelte";

  type ViewName = "home" | "board" | "list" | "calendar" | "canvas";
  export let views: readonly { readonly view: ViewName; readonly label: string }[] = [];
  export let view = "";
  export let onView: (view: string) => void = () => {};
</script>

<nav class="tabbar" aria-label="Views">
  {#each views as item (item.view)}<button
      type="button"
      class="tab"
      aria-label={`${item.label} view`}
      aria-current={view === item.view ? "page" : undefined}
      on:click={() => onView(item.view)}
    >
      <NavIcon name={item.view} /><span>{item.label}</span>
    </button>{/each}
</nav>

<style>
  .tabbar {
    display: none;
  }

  @media (max-width: 760px) {
    .tabbar {
      position: fixed;
      inset: auto 0 0 0;
      z-index: 40;
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      padding: 4px 4px calc(4px + env(safe-area-inset-bottom, 0px));
      border-top: 1px solid var(--tz-ink);
      background: var(--tz-surface);
    }

    .tab {
      display: grid;
      justify-items: center;
      align-content: center;
      gap: 3px;
      min-height: 56px;
      padding: 6px 2px 4px;
      border: 0;
      border-top: 2px solid transparent;
      background: transparent;
      color: var(--tz-muted);
      font: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }

    .tab[aria-current="page"] {
      border-top-color: var(--tz-muted);
      color: var(--tz-ink);
    }
  }
</style>
