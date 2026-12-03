<script lang="ts">
  export let canUndo = false;
  export let canRedo = false;
  export let zoomPercent = 100;
  export let onUndo: () => void = () => {};
  export let onRedo: () => void = () => {};
  export let onZoomOut: () => void = () => {};
  export let onZoomReset: () => void = () => {};
  export let onZoomIn: () => void = () => {};
  export let onFit: () => void = () => {};
  export let historyOpen = false;
  export let onHistory: () => void = () => {};
</script>

<div class="wb-zoom" role="toolbar" aria-label="Zoom and history" tabindex="-1" on:pointerdown|stopPropagation>
  <button type="button" aria-label="Undo" title="Undo (Ctrl Z)" disabled={!canUndo} on:click={onUndo}>Undo</button>
  <button type="button" aria-label="Redo" title="Redo (Ctrl Shift Z)" disabled={!canRedo} on:click={onRedo}>Redo</button>
  <button type="button" aria-label="History" aria-pressed={historyOpen} title="Who changed the whiteboard, and when" on:click={onHistory}>
    History
  </button>
  <span class="wb-divider" aria-hidden="true"></span>
  <button type="button" aria-label="Zoom out" on:click={onZoomOut}>−</button>
  <button type="button" class="wb-zoom-value" aria-label="Reset zoom to 100%" on:click={onZoomReset}>{zoomPercent}%</button>
  <button type="button" aria-label="Zoom in" on:click={onZoomIn}>+</button>
  <button type="button" aria-label="Fit all items" on:click={onFit}>Fit</button>
</div>

<style>
  .wb-zoom {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px;
    border: 1px solid var(--tz-ink);
    border-radius: 0;
    background: var(--tz-surface);
    box-shadow: none;
    right: 12px;
    bottom: 12px;
  }

  .wb-zoom button {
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

  .wb-zoom button:hover:not(:disabled) {
    background: var(--tz-surface-muted);
    color: var(--tz-ink);
  }

  .wb-zoom button:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 1px;
  }

  .wb-zoom button:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .wb-zoom-value {
    font-variant-numeric: tabular-nums;
  }

  .wb-divider {
    flex: 0 0 auto;
    width: 1px;
    height: 22px;
    margin: 0 4px;
    background: var(--tz-ink);
  }

  .wb-zoom button[aria-pressed="true"] {
    background: var(--tz-surface-muted);
    color: var(--tz-ink);
    text-decoration: underline;
  }

  @media (pointer: coarse) {
    .wb-zoom button {
      min-width: 40px;
      height: 40px;
    }
  }

  @media (max-width: 760px) {
    .wb-zoom {
      right: 8px;
      bottom: calc(76px + env(safe-area-inset-bottom, 0px));
    }
  }
</style>
