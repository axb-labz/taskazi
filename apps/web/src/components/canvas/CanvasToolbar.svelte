<script lang="ts">
  import type { WhiteboardTool } from "../../lib/canvas/whiteboard";

  export let tool: WhiteboardTool = "select";
  export let onPick: (tool: WhiteboardTool) => void = () => {};

  const tools: { tool: WhiteboardTool; label: string; key: string; group: number }[] = [
    { tool: "select", label: "Select", key: "V", group: 0 },
    { tool: "text", label: "Text", key: "T", group: 1 },
    { tool: "sticky", label: "Sticky note", key: "N", group: 1 },
    { tool: "rect", label: "Rectangle", key: "R", group: 2 },
    { tool: "ellipse", label: "Ellipse", key: "O", group: 2 },
    { tool: "line", label: "Line", key: "L", group: 2 },
    { tool: "arrow", label: "Arrow", key: "A", group: 2 },
    { tool: "task", label: "Task card", key: "K", group: 3 },
    { tool: "image", label: "Image", key: "I", group: 3 },
  ];
</script>

<div class="wb-toolbar" role="toolbar" aria-label="Whiteboard tools" tabindex="-1" on:pointerdown|stopPropagation>
  {#each tools as entry, index (entry.key)}
    {#if index > 0 && tools[index - 1].group !== entry.group}<span class="wb-divider" aria-hidden="true"></span>{/if}
    <button
      type="button"
      aria-label={entry.label}
      aria-keyshortcuts={entry.key}
      title={`${entry.label} (${entry.key})`}
      aria-pressed={tool === entry.tool}
      on:click={() => onPick(entry.tool)}
    >
      {#if entry.tool === "select"}
        <svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-2 6z" /></svg>
      {:else if entry.tool === "text"}
        <svg viewBox="0 0 24 24"><path d="M5 5h14M12 5v14" /></svg>
      {:else if entry.tool === "sticky"}
        <svg viewBox="0 0 24 24"><path d="M4 4h16v11l-5 5H4z" /><path d="M15 20v-5h5" /></svg>
      {:else if entry.tool === "rect"}
        <svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2" /></svg>
      {:else if entry.tool === "ellipse"}
        <svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="8" ry="6" /></svg>
      {:else if entry.tool === "line"}
        <svg viewBox="0 0 24 24"><path d="M5 19L19 5" /></svg>
      {:else if entry.tool === "arrow"}
        <svg viewBox="0 0 24 24"><path d="M5 19L19 5M10 5h9v9" /></svg>
      {:else if entry.tool === "task"}
        <svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 12l3 3 5-6" /></svg>
      {:else}
        <svg viewBox="0 0 24 24">
          <rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-8 8" />
        </svg>
      {/if}
    </button>
  {/each}
</div>

<style>
  .wb-toolbar {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border: 1px solid var(--tz-ink);
    border-radius: 0;
    background: var(--tz-surface);
    box-shadow: none;
    top: 12px;
    left: 50%;
    transform: translateX(-50%);
  }

  .wb-toolbar button {
    display: inline-grid;
    place-items: center;
    min-width: 34px;
    height: 34px;
    padding: 0 8px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--tz-muted);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .wb-toolbar button:hover {
    background: var(--tz-surface-muted);
    color: var(--tz-ink);
  }

  .wb-toolbar button[aria-pressed="true"] {
    background: var(--tz-ink);
    color: var(--tz-surface);
  }

  .wb-toolbar button:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 1px;
  }

  .wb-toolbar svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .wb-divider {
    flex: 0 0 auto;
    width: 1px;
    height: 22px;
    margin: 0 4px;
    background: var(--tz-ink);
  }

  @media (pointer: coarse) {
    .wb-toolbar button {
      min-width: 40px;
      height: 40px;
    }
  }

  @media (max-width: 760px) {
    .wb-toolbar {
      top: 12px;
      gap: 0;
      max-width: calc(100% - 16px);
      overflow-x: auto;
    }

    .wb-toolbar button {
      min-width: 38px;
      height: 38px;
      padding: 0 4px;
    }

    .wb-toolbar .wb-divider {
      margin: 0 3px;
    }
  }
</style>
