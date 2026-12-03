<script lang="ts">
  import type { Task } from "../../lib/types";

  type Note = NonNullable<Task["description"]>[number];

  export let description: Note[] | undefined = undefined;

  function readableNote(node: unknown): node is Note {
    if (!node || typeof node !== "object") return false;
    const record = node as Record<string, unknown>;
    const web = (value: unknown) => typeof value === "string" && /^https?:\/\//i.test(value);
    if (record.type === "image") return web(record.url) && typeof record.alt === "string";
    if (record.type === "paragraph" || record.type === "link") {
      if (record.type === "link" && !web(record.url)) return false;
      return (
        Array.isArray(record.children) &&
        record.children.every((child) => !!child && typeof child === "object" && typeof (child as { text?: unknown }).text === "string")
      );
    }
    return false;
  }

  function textOf(node: Note) {
    return node.type === "image" ? node.alt : node.children.map((child) => child.text).join("");
  }

  $: notes = (description ?? []).filter(readableNote);
</script>

{#if notes.length}
  <h3>Details</h3>
  {#each notes as node, nodeIndex (nodeIndex)}
    {#if node.type === "image"}
      <figure class="description-image">
        <img src={node.url} alt={node.alt} loading="lazy" />
        <figcaption>{node.alt}</figcaption>
      </figure>
    {:else if node.type === "link"}
      <p><a href={node.url} target="_blank" rel="noreferrer">{textOf(node)}</a></p>
    {:else}
      <p>{textOf(node)}</p>
    {/if}
  {/each}
{/if}
