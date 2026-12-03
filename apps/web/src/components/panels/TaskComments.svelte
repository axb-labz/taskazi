<script lang="ts">
  import { timeStampOf } from "../../lib/shared/dates";
  import { historyOf } from "../../lib/tasks/task-history";
  import type { Task } from "../../lib/types";

  export let events: Task["events"] = [];

  export let onAddNote: (text: string) => Promise<boolean> = async () => false;

  let draft = "";

  $: comments = historyOf(events).filter((entry) => entry.kind === "note");

  async function submit() {
    const text = draft.trim();
    if (!text) return;
    if (await onAddNote(text)) draft = "";
  }
</script>

<section class="drawer-comments" aria-labelledby="drawer-comments-title">
  <h3 id="drawer-comments-title">Comments</h3>
  {#if comments.length}
    <ol class="drawer-comments-list">
      {#each comments as comment, index (index)}
        <li>
          <div class="drawer-comments-head">
            <span class="drawer-comments-who">{comment.who}</span>
            <time datetime={comment.at}>{timeStampOf(comment.at)}</time>
          </div>
          <p>{comment.text}</p>
        </li>
      {/each}
    </ol>
  {/if}
  <form class="drawer-comments-form" on:submit|preventDefault={submit}>
    <textarea aria-label="Comment" rows="2" maxlength="2000" placeholder="Leave a comment" bind:value={draft}></textarea>
    <button type="submit" disabled={!draft.trim()}>Leave comment</button>
  </form>
</section>

<style>
  .drawer-comments {
    margin-top: 24px;
  }

  .drawer-comments-list {
    display: grid;
    gap: 12px;
    margin: 0 0 12px;
    padding: 0;
    list-style: none;
  }

  .drawer-comments-list p {
    margin: 4px 0 0;
    line-height: 1.5;
    white-space: pre-line;
  }

  .drawer-comments-head {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 12px;
    color: var(--tz-muted);
  }

  .drawer-comments-who {
    font-weight: 600;
    color: var(--tz-ink);
  }

  .drawer-comments-form {
    display: grid;
    gap: 8px;
    justify-items: start;
  }

  .drawer-comments-form textarea {
    width: 100%;
    min-height: 56px;
    padding: 9px 10px;
    border: 1px solid var(--tz-border-soft);
    background: var(--tz-surface);
    color: var(--tz-ink);
    font: inherit;
    font-size: 14px;
    resize: vertical;
  }
</style>
