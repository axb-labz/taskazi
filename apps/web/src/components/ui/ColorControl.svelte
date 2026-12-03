<script lang="ts">
  import { normalizeHex, PICKER_FALLBACK_COLOUR } from "../../lib/canvas/whiteboard";

  export let label = "Colour";
  export let value: string | null = null;
  export let palette: string[] = [];
  export let allowNone = false;

  export let custom = true;
  export let onPick: (color: string | null) => void = () => {};

  let hexDraft = "";
  $: hexDraft = value ?? "";
  $: pickerValue = value ?? palette[0] ?? PICKER_FALLBACK_COLOUR;

  function commitHex(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const normalized = normalizeHex(input.value);
    if (normalized) onPick(normalized);
    else input.value = value ?? "";
  }

  function commitPicker(event: Event) {
    onPick((event.currentTarget as HTMLInputElement).value);
  }
</script>

<div class="colour" role="group" aria-label={label}>
  <span class="colour-label">{label}</span>
  <div class="colour-row">
    {#if allowNone}
      <button
        type="button"
        class="sw sw-none"
        class:is-on={value === null}
        aria-label={`${label}: none`}
        aria-pressed={value === null}
        title="None"
        on:click={() => onPick(null)}
      ></button>
    {/if}
    {#each palette as color (color)}
      <button
        type="button"
        class="sw"
        class:is-on={value?.toLowerCase() === color.toLowerCase()}
        aria-label={`${label} ${color}`}
        aria-pressed={value?.toLowerCase() === color.toLowerCase()}
        title={color}
        style={`background:${color};`}
        on:click={() => onPick(color)}
      ></button>
    {/each}
    {#if custom}
      <label class="sw sw-custom" title="Pick any colour">
        <span class="visually-hidden">Custom {label.toLowerCase()}</span>
        <input type="color" value={pickerValue} aria-label={`Custom ${label.toLowerCase()}`} on:change={commitPicker} />
      </label>
      <input
        class="hex"
        type="text"
        maxlength="7"
        spellcheck="false"
        value={hexDraft}
        placeholder="#hex"
        aria-label={`${label} hex code`}
        on:change={commitHex}
        on:keydown={(event) => {
          if (event.key === "Enter") (event.currentTarget as HTMLInputElement).blur();
        }}
      />
    {/if}
  </div>
</div>

<style>
  .colour {
    display: grid;
    gap: 6px;
  }

  .colour-label {
    font-size: 11px;
    color: var(--tz-muted);
  }

  .colour-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .sw {
    box-sizing: border-box;
    width: 22px;
    height: 22px;
    min-width: 22px;
    min-height: 22px;
    padding: 0;
    margin: 0;
    flex: 0 0 22px;
    border: 1px solid color-mix(in srgb, var(--tz-ink) 22%, transparent);
    border-radius: 50%;
    background-color: transparent;
    cursor: pointer;
    position: relative;
    overflow: hidden;
  }

  .sw.is-on {
    outline: 2px solid var(--tz-primary);
    outline-offset: 2px;
  }

  .sw-none {
    background: var(--tz-surface);
  }

  .sw-none::after {
    content: "";
    position: absolute;
    left: 50%;
    top: -2px;
    bottom: -2px;
    width: 1.5px;
    background: var(--tz-urgent);
    transform: translateX(-50%) rotate(-45deg);
  }

  .sw-custom {
    background: var(--tz-colour-wheel);
    display: inline-block;
    cursor: pointer;
  }

  .sw-custom input[type="color"] {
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

  .hex {
    width: 84px;
    height: 28px;
    padding: 0 8px;
    border: 1px solid var(--tz-border);
    border-radius: 6px;
    background: var(--tz-surface);
    color: var(--tz-ink);
    font:
      12px ui-monospace,
      "Fira Mono",
      monospace;
  }

  .visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
</style>
