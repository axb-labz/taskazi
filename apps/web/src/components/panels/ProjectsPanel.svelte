<script lang="ts">
  import { trapFocus } from "../../lib/actions/focus-trap";
  import type { Project } from "../../lib/types";

  export let projects: Project[] = [];
  export let currentId = "";
  export let onClose: () => void = () => {};
  export let onSwitch: (id: string) => void = () => {};
  export let onNew: () => void = () => {};

  export let onSave: (item: Project, name: string, description: string) => Promise<boolean> = async () => false;
  export let onDelete: (id: string, name: string) => void = () => {};

  let editingId: string | null = null;
  let draftName = "";
  let draftDescription = "";

  function startEdit(item: Project) {
    editingId = item.id;
    draftName = item.name;
    draftDescription = item.description;
  }

  function cancelEdit() {
    editingId = null;
  }

  async function save(item: Project) {
    if (await onSave(item, draftName, draftDescription)) editingId = null;
  }

  function remove(item: Project) {
    cancelEdit();
    onDelete(item.id, item.name);
  }
</script>

<div class="drawer" role="dialog" aria-modal="true" tabindex="-1" aria-label="Projects" use:trapFocus>
  <div class="drawer-head">
    <small>Workspace</small>
    <div class="drawer-tools"><button type="button" class="close" aria-label="Close projects" on:click={onClose}>×</button></div>
  </div>
  <h2 class="drawer-title">Projects</h2>
  <p class="panel-lede">Each project has its own tasks, board and whiteboard.</p>
  <ul class="panel-list" aria-label="Project list">
    {#each projects as item (item.id)}
      <li class="panel-project">
        <div class="panel-project-head">
          <span class="panel-project-name">{item.name}</span>
          {#if item.id === currentId}<span class="panel-current">Current</span>{:else}<button
              type="button"
              on:click={() => onSwitch(item.id)}
            >
              Open
            </button>{/if}
          {#if editingId !== item.id}<button type="button" aria-label={`Edit ${item.name}`} on:click={() => startEdit(item)}>
              Edit
            </button>{/if}
        </div>
        {#if editingId === item.id}
          <label class="panel-field">Name<input bind:value={draftName} /></label>
          <label class="panel-field">
            Description<textarea rows="3" maxlength="280" placeholder="What is this project for? Optional" bind:value={draftDescription}
            ></textarea>
          </label>
          <div class="panel-edit-actions">
            {#if projects.length > 1}<button type="button" class="drawer-delete" on:click={() => remove(item)}>Delete project</button>{/if}
            <span class="panel-spacer"></span>
            <button type="button" aria-label="Cancel editing" title="Cancel" on:click={cancelEdit}>×</button>
            <button type="button" class="primary" on:click={() => save(item)}>Save</button>
          </div>
        {/if}
      </li>
    {:else}
      <li class="muted">No projects yet.</li>
    {/each}
  </ul>
  <div class="panel-foot"><button type="button" class="primary" on:click={onNew}>New project</button></div>
</div>

<style>
  .panel-lede {
    margin: 0 0 24px;
    line-height: 1.5;
    color: var(--tz-muted);
  }

  .panel-list {
    display: grid;
    gap: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .panel-project {
    display: grid;
    gap: 8px;
    padding: 16px 0;
    border-top: 1px solid var(--tz-border);
  }

  .panel-project-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .panel-current {
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    color: var(--tz-muted);
  }

  .panel-project .drawer-delete {
    justify-self: start;
  }

  .panel-foot {
    margin-top: 24px;
  }

  .panel-project-name {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-size: 15px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .panel-field {
    display: grid;
    gap: 6px;
    font-size: 13px;
    color: var(--tz-muted);
  }

  .panel-field input,
  .panel-field textarea {
    padding: 8px 10px;
    border: 1px solid var(--tz-border);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 14px;
  }

  .panel-field textarea {
    min-height: 72px;
  }

  .panel-edit-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .panel-spacer {
    flex: 1;
  }
</style>
