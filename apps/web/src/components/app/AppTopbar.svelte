<script lang="ts">
  import NavIcon from "../ui/NavIcon.svelte";

  export let views: readonly { readonly view: string; readonly label: string }[] = [];
  export let view = "";
  export let projectsOpen = false;
  export let onView: (view: string) => void = () => {};
  export let onOpenProjects: () => void = () => {};
  export let onOpenSettings: () => void = () => {};
</script>

<div class="workspace-topbar" aria-label="Workspace toolbar">
  <div class="topbar-brand" role="img" aria-label="Taskazi">
    <img class="topbar-mark" src="/brand/taskazi-small.svg" alt="" aria-hidden="true" /><img
      class="topbar-wordmark"
      src="/brand/taskazi-wordmark.svg"
      alt=""
      aria-hidden="true"
    />
  </div>
  <nav class="topbar-actions" aria-label="Workspace navigation">
    {#each views as item (item.view)}<button
        type="button"
        aria-label={`${item.label} view`}
        aria-current={view === item.view ? "page" : undefined}
        on:click={() => onView(item.view)}
      >
        {item.label}
      </button>{/each}
  </nav>
  <div class="topbar-project">
    <button
      type="button"
      class="projects-trigger"
      aria-label="Projects"
      title="Projects"
      aria-haspopup="dialog"
      aria-expanded={projectsOpen}
      on:click={onOpenProjects}
    >
      <NavIcon name="projects" size={18} />
    </button><button type="button" aria-label="Open settings" title="Settings" on:click={onOpenSettings}>
      <NavIcon name="settings" size={18} />
    </button>
  </div>
</div>

<style>
  @media (max-width: 760px) {
    .topbar-actions {
      display: none;
    }
    .topbar-mark {
      display: none;
    }
    .topbar-wordmark {
      display: block;
    }
  }
</style>
