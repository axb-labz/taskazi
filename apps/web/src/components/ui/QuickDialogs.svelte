<script lang="ts">
  import ColourRow from "./ColourRow.svelte";
  import { trapFocus } from "../../lib/actions/focus-trap";
  import { PRIORITY_LEVELS, priorityLabel } from "../../lib/tasks/priority";

  export let blockTaskId: string | null = null;
  export let blockTitle = "This task";
  export let blockReasonDraft = "";
  export let onBlockSubmit: (event: SubmitEvent) => void = () => {};
  export let onBlockClose: () => void = () => {};

  export let taskOpen = false;
  export let taskDraft = "";
  export let taskDraftDescription = "";
  export let taskDraftPriority = "normal";
  export let taskDraftColour = "slate";
  export let newTaskStart = "";
  export let newTaskDue = "";
  export let colourChoices: { key: string; label: string; tone?: string | null }[] = [];
  export let onTaskSubmit: (event: SubmitEvent) => void = () => {};

  export let projectOpen = false;
  export let projectDraft = "";
  export let projectDescriptionDraft = "";
  export let onProjectSubmit: (event: SubmitEvent) => void = () => {};
</script>

{#if blockTaskId}<div
    class="dialog-backdrop"
    role="dialog"
    aria-modal="true"
    tabindex="-1"
    aria-labelledby="block-title"
    on:mousedown|self={onBlockClose}
    use:trapFocus
  >
    <form class="quick-dialog" on:submit={onBlockSubmit}>
      <button class="dialog-close" type="button" aria-label="Close" on:click={onBlockClose}>×</button><span class="eyebrow">BLOCKED</span>
      <h2 id="block-title">Mark as blocked</h2>
      <p>{blockTitle} stays here until the blocker is cleared.</p>
      <label>
        What is in the way?<input
          required
          maxlength="500"
          data-autofocus
          bind:value={blockReasonDraft}
          placeholder="e.g. Waiting for sandbox API keys"
        />
      </label>
      <div class="dialog-actions">
        <button type="button" on:click={onBlockClose}>Cancel</button><button class="primary">Mark blocked</button>
      </div>
    </form>
  </div>{/if}
{#if taskOpen}<div
    class="dialog-backdrop"
    role="dialog"
    aria-modal="true"
    tabindex="-1"
    aria-label="Add a task"
    on:mousedown|self={() => (taskOpen = false)}
    use:trapFocus
  >
    <form class="quick-dialog" on:submit={onTaskSubmit}>
      <button class="dialog-close" type="button" aria-label="Close" on:click={() => (taskOpen = false)}>×</button><span class="eyebrow">
        NEW TASK
      </span>
      <h2>Add a task</h2>
      <p>Capture the next piece of work.</p>
      <label>Task title<input required data-autofocus bind:value={taskDraft} placeholder="e.g. Draft the launch plan" /></label><label>
        Description<textarea
          rows="3"
          aria-label="New task description"
          bind:value={taskDraftDescription}
          placeholder="What needs doing and why? Optional"></textarea>
      </label><label>
        Priority<select aria-label="New task priority" bind:value={taskDraftPriority}>
          {#each PRIORITY_LEVELS as level (level)}<option value={level}>{priorityLabel(level)}</option>{/each}
        </select>
      </label>
      <div class="dialog-colour">
        <span>Colour</span><ColourRow
          label="New task colour"
          value={taskDraftColour}
          options={colourChoices}
          onPick={(key) => (taskDraftColour = key)}
        />
      </div>
      <div class="dialog-dates">
        <label>Start date<input type="date" aria-label="New task start date" bind:value={newTaskStart} /></label><label>
          Due date<input type="date" aria-label="New task due date" bind:value={newTaskDue} />
        </label>
      </div>
      <div class="dialog-actions">
        <button type="button" on:click={() => (taskOpen = false)}>Cancel</button><button class="primary">Add task</button>
      </div>
    </form>
  </div>{/if}
{#if projectOpen}<div
    class="dialog-backdrop"
    role="dialog"
    aria-modal="true"
    tabindex="-1"
    aria-label="Create a project"
    on:mousedown|self={() => (projectOpen = false)}
    use:trapFocus
  >
    <form class="quick-dialog" on:submit={onProjectSubmit}>
      <button class="dialog-close" type="button" aria-label="Close" on:click={() => (projectOpen = false)}>×</button><span class="eyebrow">
        NEW PROJECT
      </span>
      <h2>Create a project</h2>
      <p>Give this workspace a clear home.</p>
      <label>Project name<input required data-autofocus bind:value={projectDraft} placeholder="e.g. Website relaunch" /></label><label>
        Description<textarea rows="3" maxlength="280" bind:value={projectDescriptionDraft} placeholder="What is this project for? Optional"
        ></textarea>
      </label>
      <div class="dialog-actions">
        <button type="button" on:click={() => (projectOpen = false)}>Cancel</button><button class="primary">Create project</button>
      </div>
    </form>
  </div>{/if}

<style>
  :root .quick-dialog {
    border-color: var(--tz-border);
  }

  :root .quick-dialog input:not([type="checkbox"]),
  :root .quick-dialog select,
  :root .quick-dialog textarea {
    border-color: var(--tz-border);
  }

  :root .quick-dialog .dialog-actions button:not(.primary) {
    border-color: var(--tz-border);
  }

  .dialog-colour {
    display: grid;
    gap: 8px;
    margin-top: 16px;
    font-size: 12px;
    font-weight: 600;
    color: var(--tz-ink);
  }
</style>
