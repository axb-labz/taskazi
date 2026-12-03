<script lang="ts">
  import { shortDate } from "../../lib/shared/dates";
  import ColourRow from "../ui/ColourRow.svelte";
  import TaskBlockForm from "./TaskBlockForm.svelte";
  import TaskChecklist from "./TaskChecklist.svelte";
  import TaskHistory from "./TaskHistory.svelte";
  import TaskDetails from "./TaskDetails.svelte";
  import TaskComments from "./TaskComments.svelte";
  import { trapFocus } from "../../lib/actions/focus-trap";
  import { DEFAULT_COLOUR, colourLabel } from "../../lib/tasks/task-colour";
  import { PRIORITY_LEVELS, priorityLabel } from "../../lib/tasks/priority";
  import { boardColumnOf, taskListSections } from "../../lib/tasks/task-list";
  import type { Task } from "../../lib/types";

  export let task: Task;
  export let colourChoices: { key: string; label: string; tone: string }[] = [];
  export let onClose: () => void = () => {};

  export let onPatch: (body: Record<string, unknown>) => Promise<boolean> = async () => false;
  export let onDelete: () => void = () => {};
  export let onMarkBlocked: (reason: string) => Promise<boolean> = async () => false;
  export let onClearBlocker: () => void = () => {};
  export let onAddNote: (text: string) => Promise<boolean> = async () => false;

  export let editing = false;

  $: columnLabel = taskListSections.find((section) => section.status === boardColumnOf(task))?.label ?? "";
</script>

<div class="drawer" role="dialog" aria-modal="true" tabindex="-1" aria-label="Task details" use:trapFocus>
  <div class="drawer-head">
    <small>{task.id} · {columnLabel}</small>
    <div class="drawer-tools">
      <button
        type="button"
        class="drawer-icon"
        class:is-active={editing}
        aria-pressed={editing}
        aria-label={editing ? "Finish editing" : "Edit task"}
        title={editing ? "Finish editing" : "Edit task"}
        on:click={() => (editing = !editing)}
      >
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="M13.5 6.5l4 4" />
        </svg>
      </button>
      <button type="button" class="close" aria-label="Close task" on:click={onClose}>×</button>
    </div>
  </div>

  {#if editing}
    <p class="drawer-hint">Changes save as you go. Press the pencil when you are done.</p>
    <label class="drawer-field">
      Title<input
        aria-label="Task title"
        value={task.title}
        on:change={(event) => onPatch({ title: (event.currentTarget as HTMLInputElement).value.trim() })}
      />
    </label>
    <label class="drawer-field">
      Description<textarea
        aria-label="Task description"
        rows="3"
        value={task.brief}
        on:change={(event) => onPatch({ brief: (event.currentTarget as HTMLTextAreaElement).value.trim() })}></textarea>
    </label>
    <div class="drawer-grid">
      <label class="drawer-field">
        Status<select
          aria-label="Task status"
          value={boardColumnOf(task)}
          on:change={(event) => onPatch({ status: (event.currentTarget as HTMLSelectElement).value })}
        >
          {#each taskListSections as section (section.status)}<option value={section.status} disabled={section.status === "blocked"}>
              {section.label}
            </option>{/each}
        </select>
      </label>
      <label class="drawer-field">
        Priority<select
          aria-label="Task priority"
          value={task.priority}
          on:change={(event) => onPatch({ priority: (event.currentTarget as HTMLSelectElement).value })}
        >
          {#each PRIORITY_LEVELS as level (level)}<option value={level}>{priorityLabel(level)}</option>{/each}
        </select>
      </label>
      <label class="drawer-field">
        Start date<input
          type="date"
          aria-label="Start date"
          value={task.startDate ?? ""}
          on:change={(event) => onPatch({ startDate: (event.currentTarget as HTMLInputElement).value || null })}
        />
      </label>
      <label class="drawer-field">
        Due date<input
          type="date"
          aria-label="Due date"
          value={task.dueDate ?? ""}
          on:change={(event) => onPatch({ dueDate: (event.currentTarget as HTMLInputElement).value || null })}
        />
      </label>
    </div>
    <div class="drawer-colour">
      <span>Colour</span><ColourRow
        label="Task colour"
        value={task.color ?? DEFAULT_COLOUR}
        options={colourChoices}
        onPick={(key) => onPatch({ color: key })}
      />
    </div>
    <TaskBlockForm {task} {onClearBlocker} {onMarkBlocked} />
  {:else}
    <h2 class="drawer-title">{task.title}</h2>
    {#if task.brief}<p class="drawer-brief">{task.brief}</p>{/if}
    <dl class="drawer-facts">
      <div>
        <dt>Status</dt>
        <dd>{columnLabel}</dd>
      </div>
      <div>
        <dt>Priority</dt>
        <dd>{priorityLabel(task.priority)}</dd>
      </div>
      <div>
        <dt>Colour</dt>
        <dd>{colourLabel(task.color)}</dd>
      </div>
      {#if task.startDate}<div>
          <dt>Start</dt>
          <dd>{shortDate(task.startDate)}</dd>
        </div>{/if}
      {#if task.dueDate}<div>
          <dt>Due</dt>
          <dd>{shortDate(task.dueDate)}</dd>
        </div>{/if}
      {#if task.labels?.length}<div>
          <dt>Labels</dt>
          <dd>{task.labels.join(", ")}</dd>
        </div>{/if}
    </dl>
    {#if task.blocker}<div class="drawer-blocker">
        <strong>Blocked</strong>
        <p>{task.blocker}</p>
      </div>{/if}
  {/if}

  <TaskDetails description={task.description} />
  <TaskChecklist checklist={task.checklist} {editing} {onPatch} />
  <TaskComments events={task.events ?? []} {onAddNote} />
  {#if !editing}<TaskHistory events={task.events ?? []} />{/if}
  {#if editing}
    <div class="drawer-footer"><button type="button" class="drawer-delete" on:click={onDelete}>Delete task</button></div>
  {/if}
</div>

<style>
  .drawer-icon.is-active {
    border-color: var(--tz-primary);
    background: var(--tz-primary);
    color: var(--tz-on-primary);
  }

  .drawer-brief {
    margin: 0 0 20px;
    line-height: 1.55;
    white-space: pre-line;
  }

  .drawer-facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 20px;
    margin: 0 0 20px;
  }

  .drawer-facts dt {
    font-size: 12px;
    color: var(--tz-muted);
  }

  .drawer-facts dd {
    margin: 4px 0 0;
    font-size: 15px;
    font-weight: 600;
  }

  .drawer-footer {
    margin-top: 32px;
    padding-top: 20px;
    border-top: 1px solid var(--tz-border-soft);
  }

  :root .drawer-field input,
  :root .drawer-field select,
  :root .drawer-field textarea {
    width: 100%;
    min-width: 0;
    padding: 9px 10px;
    border: 1px solid var(--tz-border-soft);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 15px;
    font-weight: 400;
  }

  :root .drawer-field input,
  :root .drawer-field select {
    height: 40px;
  }

  .drawer-field textarea {
    min-height: 76px;
    line-height: 1.45;
    resize: vertical;
  }

  :root .drawer-field input[aria-label="Task title"] {
    height: auto;
    padding: 6px 0;
    border: 0;
    border-bottom: 1px solid var(--tz-border-soft);
    font-family: var(--tz-font-display);
    font-size: 1.5rem;
    font-weight: 800;
    letter-spacing: -0.01em;
  }

  .drawer-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0 16px;
  }

  .drawer-hint {
    margin: 0 0 20px;
    font-size: 13px;
    color: var(--tz-muted);
  }

  .drawer-tools .drawer-icon.is-active,
  .drawer-tools .drawer-icon.is-active:hover {
    border-color: var(--tz-primary);
    background: var(--tz-primary);
    color: var(--tz-on-primary);
  }

  .drawer-colour {
    display: grid;
    gap: 8px;
    margin-top: 16px;
    font-size: 12px;
    font-weight: 600;
    color: var(--tz-ink);
  }
</style>
