<script lang="ts">
  import { HIGHLIGHT_COLORS, INK_COLORS, normalizeHex, PICKER_FALLBACK_COLOUR } from "../../lib/canvas/whiteboard";

  export let style = "";

  export let inline = false;

  export let inkColours: string[] = INK_COLORS;

  export let customText = true;
  export let onCommand: (command: string, value?: string) => void = () => {};

  let customHex = PICKER_FALLBACK_COLOUR;

  function run(command: string, value?: string) {
    return (event: MouseEvent) => {
      event.preventDefault();
      onCommand(command, value);
    };
  }

  function keyRun(command: string, value?: string) {
    return (event: MouseEvent) => {
      if (event.detail === 0) onCommand(command, value);
    };
  }

  function customColour(event: Event) {
    const normalized = normalizeHex((event.currentTarget as HTMLInputElement).value);
    if (normalized) onCommand("foreColor", normalized);
  }
</script>

<div class="rich" class:inline role="toolbar" aria-label="Text formatting" tabindex="-1" {style} on:pointerdown|stopPropagation>
  <button type="button" class="rich-btn" aria-label="Bold" title="Bold (Ctrl B)" on:mousedown={run("bold")} on:click={keyRun("bold")}>
    <b>B</b>
  </button>
  <button
    type="button"
    class="rich-btn"
    aria-label="Italic"
    title="Italic (Ctrl I)"
    on:mousedown={run("italic")}
    on:click={keyRun("italic")}
  >
    <i>I</i>
  </button>
  <button
    type="button"
    class="rich-btn"
    aria-label="Underline"
    title="Underline (Ctrl U)"
    on:mousedown={run("underline")}
    on:click={keyRun("underline")}
  >
    <u>U</u>
  </button>
  <span class="rich-divider" aria-hidden="true"></span>
  <span class="rich-label">Highlight</span>
  {#each HIGHLIGHT_COLORS as colour (colour)}
    <button
      type="button"
      class="rich-swatch"
      aria-label={`Highlight ${colour}`}
      title={`Highlight ${colour}`}
      style={`background:${colour};`}
      on:mousedown={run("hiliteColor", colour)}
      on:click={keyRun("hiliteColor", colour)}
    ></button>
  {/each}
  <button
    type="button"
    class="rich-btn"
    aria-label="Remove highlight"
    title="Remove highlight"
    on:mousedown={run("hiliteColor", "transparent")}
    on:click={keyRun("hiliteColor", "transparent")}
  >
    None
  </button>
  <span class="rich-divider" aria-hidden="true"></span>
  <span class="rich-label">Text</span>
  {#each inkColours as colour (colour)}
    <button
      type="button"
      class="rich-swatch"
      aria-label={`Text colour ${colour}`}
      title={`Text colour ${colour}`}
      style={`background:${colour};`}
      on:mousedown={run("foreColor", colour)}
      on:click={keyRun("foreColor", colour)}
    ></button>
  {/each}
  {#if customText}
    <label class="rich-custom" title="Custom text colour">
      <span class="visually-hidden">Custom text colour</span>
      <input
        type="color"
        bind:value={customHex}
        aria-label="Custom text colour"
        on:change={customColour}
        on:mousedown={(event) => event.stopPropagation()}
      />
    </label>
  {/if}
  <span class="rich-divider" aria-hidden="true"></span>
  <button
    type="button"
    class="rich-btn"
    aria-label="Clear formatting"
    title="Clear formatting"
    on:mousedown={run("removeFormat")}
    on:click={keyRun("removeFormat")}
  >
    Clear
  </button>
</div>

<style>
  .rich {
    position: absolute;
    z-index: 4;
    display: flex;
    align-items: center;
    gap: 4px;
    padding: 5px 6px;
    border: 1px solid var(--tz-border);
    border-radius: 10px;
    background: var(--tz-surface);
    box-shadow: var(--tz-shadow-md);
    white-space: nowrap;
  }

  .rich.inline {
    position: static;
    flex-wrap: wrap;
    row-gap: 6px;
    padding: 0;
    border: 0;
    background: transparent;
    white-space: normal;
  }

  .rich-btn {
    min-width: 30px;
    height: 30px;
    padding: 0 8px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    color: var(--tz-ink);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .rich-btn:hover {
    background: var(--tz-surface-muted);
  }

  .rich-swatch {
    box-sizing: border-box;
    width: 20px;
    height: 20px;
    min-width: 20px;
    min-height: 20px;
    padding: 0;
    flex: 0 0 20px;
    border: 1px solid color-mix(in srgb, var(--tz-ink) 22%, transparent);
    border-radius: 50%;
    cursor: pointer;
  }

  .rich-custom {
    position: relative;
    box-sizing: border-box;
    width: 20px;
    height: 20px;
    flex: 0 0 20px;
    border-radius: 50%;
    background: var(--tz-colour-wheel);
    cursor: pointer;
    overflow: hidden;
  }

  .rich-custom input[type="color"] {
    position: absolute;
    inset: -6px;
    width: calc(100% + 12px);
    height: calc(100% + 12px);
    margin: 0;
    padding: 0;
    border: 0;
    opacity: 0;
    cursor: pointer;
  }

  .rich-label {
    font-size: 11px;
    color: var(--tz-muted);
    padding: 0 2px;
  }

  .rich-divider {
    width: 1px;
    height: 20px;
    margin: 0 4px;
    background: var(--tz-border);
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
</style>
