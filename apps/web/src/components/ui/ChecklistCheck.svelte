<script lang="ts">
  export let state: "todo" | "doing" | "done" = "todo";
  export let size = 18;
</script>

<svg
  viewBox="0 0 18 18"
  width={size}
  height={size}
  fill="none"
  stroke="currentColor"
  stroke-width="1.6"
  stroke-linecap="square"
  aria-hidden="true"
  focusable="false"
>
  <rect x="1.5" y="1.5" width="15" height="15" />
  {#if state === "doing"}
    <path d="M5 9h8" stroke-width="2" />
  {:else if state === "done"}
    <path d="M5 9.5l2.6 2.6L13 6.5" stroke-width="2" />
  {/if}
</svg>
