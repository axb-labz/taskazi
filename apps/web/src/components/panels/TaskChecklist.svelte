<script lang="ts">
  import ChecklistCheck from "../ui/ChecklistCheck.svelte";
  import type { Task } from "../../lib/types";

  type ChecklistItem = Task["checklist"][number];
  type ChecklistState = ChecklistItem["state"];

  export let checklist: ChecklistItem[] = [];
  export let editing = false;
  export let onPatch: (body: Record<string, unknown>) => Promise<boolean> = async () => false;

  const CHECKLIST_LABEL: Record<ChecklistState, string> = { todo: "To do", doing: "In progress", done: "Done" };
  const NEXT_CHECKLIST_STATE: Record<ChecklistState, ChecklistState> = { todo: "doing", doing: "done", done: "todo" };

  let newChecklistText = "";
  let editingChecklistId: string | null = null;
  let checklistDraft = "";

  let pendingList: ChecklistItem[] | null = null;

  async function change(build: (list: ChecklistItem[]) => ChecklistItem[]): Promise<boolean> {
    const next = build(pendingList ?? checklist);
    pendingList = next;
    const saved = await onPatch({ checklist: next });
    if (pendingList === next) pendingList = null;
    return saved;
  }

  function toggle(item: ChecklistItem) {
    const nextState = NEXT_CHECKLIST_STATE[item.state];
    void change((list) =>
      list.map((entry) => (entry.id === item.id ? { ...entry, state: nextState, checked: nextState === "done" } : entry)),
    );
  }

  function startEdit(item: ChecklistItem) {
    editingChecklistId = item.id;
    checklistDraft = item.text;
  }

  function saveEdit(item: ChecklistItem) {
    const text = checklistDraft.trim();
    editingChecklistId = null;
    if (!text || text === item.text) return;
    void change((list) => list.map((entry) => (entry.id === item.id ? { ...entry, text } : entry)));
  }

  function remove(item: ChecklistItem) {
    void change((list) => list.filter((entry) => entry.id !== item.id));
  }

  function reorder(item: ChecklistItem, delta: number) {
    void change((list) => {
      const index = list.findIndex((entry) => entry.id === item.id);
      const nextIndex = index + delta;
      if (index < 0 || nextIndex < 0 || nextIndex >= list.length) return list;
      const next = [...list];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  async function add() {
    const text = newChecklistText.trim();
    if (!text) return;
    if (await change((list) => [...list, { id: `new-${Date.now()}`, text, state: "todo", checked: false }])) newChecklistText = "";
  }
</script>

{#if editing}
  <h3>Checklist</h3>
  {#each checklist as item (item.id)}
    <div class="checklist-row">
      <button
        type="button"
        class="check-toggle"
        aria-label={`${item.text}: ${CHECKLIST_LABEL[item.state]}. Change to ${CHECKLIST_LABEL[NEXT_CHECKLIST_STATE[item.state]]}`}
        title={`${CHECKLIST_LABEL[item.state]}, click for ${CHECKLIST_LABEL[NEXT_CHECKLIST_STATE[item.state]].toLowerCase()}`}
        on:click={() => toggle(item)}
      >
        <ChecklistCheck state={item.state} />
      </button>
      {#if editingChecklistId === item.id}
        <input
          class="checklist-input"
          aria-label="Checklist item text"
          bind:value={checklistDraft}
          on:keydown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              saveEdit(item);
            }
            if (event.key === "Escape") {
              event.stopPropagation();
              editingChecklistId = null;
            }
          }}
        />
        <button on:click={() => saveEdit(item)}>Save</button>
      {:else}
        <span>{item.text}</span>
        <button on:click={() => startEdit(item)}>Edit</button>
      {/if}
      <button disabled={checklist.indexOf(item) === 0} on:click={() => reorder(item, -1)}>↑</button>
      <button disabled={checklist.indexOf(item) === checklist.length - 1} on:click={() => reorder(item, 1)}>↓</button>
      <button on:click={() => remove(item)}>Remove</button>
    </div>
  {/each}
  <form class="checklist-add" on:submit|preventDefault={add}>
    <input aria-label="New checklist item" placeholder="Add a checklist item" bind:value={newChecklistText} />
    <button type="submit">Add</button>
  </form>
{:else if checklist.length}
  <h3>Checklist</h3>
  <ul class="drawer-checklist">
    {#each checklist as item (item.id)}
      <li class="drawer-check-row">
        <button
          type="button"
          class="check-toggle"
          aria-label={`${item.text}: ${CHECKLIST_LABEL[item.state]}. Change to ${CHECKLIST_LABEL[NEXT_CHECKLIST_STATE[item.state]]}`}
          title={`${CHECKLIST_LABEL[item.state]}, click for ${CHECKLIST_LABEL[NEXT_CHECKLIST_STATE[item.state]].toLowerCase()}`}
          on:click={() => toggle(item)}
        >
          <ChecklistCheck state={item.state} />
        </button>
        <span class="drawer-check-text" class:is-done={item.state === "done"}>{item.text}</span>
        <span class="drawer-state">{CHECKLIST_LABEL[item.state]}</span>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .drawer-checklist {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .drawer-check-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .drawer-check-text {
    flex: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .drawer-check-text.is-done {
    color: var(--tz-muted);
    text-decoration: line-through;
  }

  .drawer-state {
    display: inline-block;
    min-width: 60px;
    font-size: 12px;
    font-weight: 600;
    color: var(--tz-muted);
  }

  .checklist-add {
    display: flex;
    gap: 8px;
    margin-top: 10px;
  }

  :root .checklist-add input:not([type="checkbox"]) {
    flex: 1;
    min-width: 0;
    padding: 8px 10px;
    border: 1px solid var(--tz-border-soft);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 14px;
  }

  .check-toggle {
    display: inline-grid;
    flex: 0 0 auto;
    place-items: center;
    width: 32px;
    height: 32px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--tz-ink);
  }

  .check-toggle:hover {
    background: var(--tz-surface-muted);
  }

  .checklist-row {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 8px;
    padding: 8px 0;
    border-bottom: 1px solid var(--tz-border-soft);
  }

  .checklist-row > span {
    flex: 1;
    min-width: 0;
    font-size: 15px;
    overflow-wrap: anywhere;
  }

  .checklist-row > button:not(.check-toggle) {
    flex: 0 0 auto;
    height: 32px;
    padding: 0 9px;
    font-size: 12px;
  }

  :root .checklist-row input:not([type="checkbox"]) {
    flex: 1;
    min-width: 0;
    height: 32px;
    padding: 0 8px;
    border: 1px solid var(--tz-border-soft);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 14px;
  }
</style>
