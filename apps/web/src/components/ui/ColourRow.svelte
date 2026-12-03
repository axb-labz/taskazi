<script lang="ts">
  export let label = "Colour";
  export let value = "";

  export let options: { key: string; label: string; tone?: string | null }[] = [];
  export let onPick: (key: string) => void = () => {};
</script>

<div class="colour-row" role="radiogroup" aria-label={label}>
  {#each options as option (option.key)}
    <button
      type="button"
      role="radio"
      aria-checked={value === option.key}
      aria-label={option.label}
      title={option.label}
      class="colour-option"
      class:is-on={value === option.key}
      on:click={() => onPick(option.key)}
    >
      <span
        class="colour-swatch"
        class:is-empty={!option.tone}
        style={option.tone ? `--swatch:${option.tone};` : undefined}
        aria-hidden="true"
      ></span>
      <span class="colour-name">{option.label}</span>
    </button>
  {/each}
</div>

<style>
  .colour-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 4px;
  }

  .colour-option {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 32px;
    padding: 4px 8px 4px 6px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--tz-muted);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .colour-option:hover {
    color: var(--tz-ink);
  }

  .colour-option.is-on {
    border-color: var(--tz-ink);
    color: var(--tz-ink);
    font-weight: 600;
  }

  .colour-option:focus-visible {
    outline: 2px solid var(--tz-focus);
    outline-offset: 1px;
  }

  .colour-swatch {
    width: 14px;
    height: 14px;
    flex: 0 0 auto;
    background: var(--swatch, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--tz-ink) 35%, transparent);
  }

  .colour-swatch.is-empty {
    background: repeating-linear-gradient(135deg, transparent 0 3px, color-mix(in srgb, var(--tz-ink) 45%, transparent) 3px 4px);
  }

  .colour-name {
    white-space: nowrap;
  }
</style>
