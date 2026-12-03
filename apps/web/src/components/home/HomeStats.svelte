<script lang="ts">
  export let stats: { label: string; value: number; view: "board" | "list" | "calendar"; hue: string }[] = [];
  export let onOpenView: (view: "board" | "list" | "calendar") => void = () => {};
</script>

<div class="home-ledger" role="group" aria-label="At a glance">
  {#each stats as stat (stat.label)}
    <button type="button" class="home-stat" style={`--hue:${stat.hue};`} on:click={() => onOpenView(stat.view)}>
      <strong>{stat.value}</strong>
      <span>{stat.label}</span>
    </button>
  {/each}
</div>
