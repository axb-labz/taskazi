<script lang="ts">
  import ColorControl from "../ui/ColorControl.svelte";
  import RichToolbar from "../ui/RichToolbar.svelte";
  import { INK_COLORS, STICKY_COLORS, readableInk, type WhiteboardItem } from "../../lib/canvas/whiteboard";

  export let style = "";

  export let formatTarget: WhiteboardItem | null = null;
  export let dark = false;
  export let fillable: WhiteboardItem[] = [];
  export let shapes: WhiteboardItem[] = [];
  export let stickies: WhiteboardItem[] = [];

  export let imageTarget: WhiteboardItem | null = null;

  export let outlineAllowNone = false;
  export let onFormat: (command: string, value?: string) => void = () => {};
  export let onFill: (color: string | null) => void = () => {};
  export let onOutline: (color: string | null) => void = () => {};
  export let onColour: (color: string | null) => void = () => {};
  export let onFront: () => void = () => {};
  export let onDuplicate: () => void = () => {};
  export let onDelete: () => void = () => {};
  export let onAlt: (text: string) => void = () => {};

  $: inkColours = INK_COLORS.map((colour) => readableInk(colour, dark));
</script>

<div
  class="wb-selection"
  class:has-format={formatTarget !== null}
  role="toolbar"
  aria-label="Selection"
  tabindex="-1"
  {style}
  on:pointerdown|stopPropagation
>
  {#if formatTarget}
    <RichToolbar inline customText={formatTarget.kind !== "sticky"} {inkColours} onCommand={onFormat} />
    <span class="wb-divider-h" aria-hidden="true"></span>
  {/if}
  {#if imageTarget}
    <label class="wb-alt">
      <span>Description</span>
      <input
        type="text"
        maxlength="300"
        value={imageTarget.alt ?? ""}
        placeholder="What does this image show?"
        on:change={(event) => onAlt((event.currentTarget as HTMLInputElement).value)}
      />
    </label>
    <span class="wb-divider-h" aria-hidden="true"></span>
  {/if}
  {#if fillable.length}
    <ColorControl label="Fill" value={fillable[0].fill} palette={INK_COLORS} allowNone onPick={onFill} />
  {/if}
  {#if shapes.length}
    <ColorControl label="Outline" value={shapes[0].color} palette={INK_COLORS} allowNone={outlineAllowNone} onPick={onOutline} />
  {/if}
  {#if stickies.length}
    <ColorControl label="Colour" value={stickies[0].color} palette={STICKY_COLORS} custom={false} onPick={onColour} />
  {/if}
  {#if fillable.length || shapes.length || stickies.length}<span class="wb-divider-h" aria-hidden="true"></span>{/if}
  <div class="wb-actions">
    <button type="button" class="wb-action" on:click={onFront}>Bring to front</button>
    <button type="button" class="wb-action" on:click={onDuplicate}>Duplicate</button>
    <button type="button" class="wb-action wb-danger" on:click={onDelete}>Delete</button>
  </div>
</div>

<style>
  .wb-selection {
    position: absolute;
    display: grid;
    align-items: center;
    gap: 10px;
    min-width: 260px;
    padding: 12px;
    border: 1px solid var(--tz-ink);
    border-radius: 0;
    background: var(--tz-surface);
    box-shadow: none;
  }

  .wb-selection.has-format {
    width: min(560px, calc(100vw - 16px));
  }

  .wb-divider-h {
    height: 1px;
    background: var(--tz-border);
  }

  .wb-alt {
    display: grid;
    gap: 4px;
    font-size: 12px;
    color: var(--tz-muted);
  }

  .wb-alt input {
    min-height: 34px;
    padding: 0 8px;
    border: 1px solid var(--tz-border);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 13px;
  }

  .wb-alt input:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: -1px;
  }

  .wb-actions {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }

  .wb-action {
    min-height: 30px;
    padding: 0 10px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--tz-muted);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .wb-action:hover {
    background: var(--tz-surface-muted);
    color: var(--tz-ink);
  }

  .wb-action.wb-danger {
    color: var(--tz-urgent);
  }

  .wb-selection button {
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

  .wb-selection button:hover {
    background: var(--tz-surface-muted);
    color: var(--tz-ink);
  }

  .wb-selection button:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 1px;
  }

  .wb-selection .wb-danger {
    color: var(--tz-urgent);
  }

  @media (pointer: coarse) {
    .wb-selection button {
      min-width: 40px;
      height: 40px;
    }
  }
</style>
