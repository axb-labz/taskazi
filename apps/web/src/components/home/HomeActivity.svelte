<script lang="ts">
  import { addDays, localDate } from "../../lib/shared/dates";
  import { colourVar } from "../../lib/tasks/task-colour";

  export let changes: { taskId: string; title: string; kind: string; label: string; detail: string; byline: string; at: string }[] = [];
  export let today = "";
  export let onTaskSelect: (taskId: string) => void = () => {};

  const EVENT_HUE: Record<string, string> = {
    done: "green",
    blocked: "red",
    unblocked: "teal",
    moved: "blue",
    released: "violet",
    submitted: "violet",
    revision: "red",
    discarded: "slate",
    progress: "blue",
    note: "teal",
  };

  function eventHue(kind: string) {
    return colourVar(EVENT_HUE[kind] ?? "slate") ?? "var(--tz-muted)";
  }

  function changeDay(at: string) {
    const when = new Date(at);
    const iso = localDate(when);
    if (iso === today) return "Today";
    if (iso === addDays(today, -1)) return "Yesterday";
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(when);
  }
</script>

<section class="home-panel" aria-labelledby="changes-title">
  <div class="home-panel-head">
    <h2 id="changes-title">Recent activity</h2>
  </div>
  {#if changes.length}
    <ol class="home-timeline">
      {#each changes as change (change.taskId)}
        <li style={`--hue:${eventHue(change.kind)};`}>
          <button type="button" class="home-event" on:click={() => onTaskSelect(change.taskId)}>
            <span class="home-event-meta">{change.label} · {changeDay(change.at)}{change.byline ? ` · by ${change.byline}` : ""}</span>
            <span class="home-event-title">{change.title}</span>
            {#if change.detail}<span class="home-event-detail">{change.detail}</span>{/if}
          </button>
        </li>
      {/each}
    </ol>
  {:else}
    <p class="home-quiet">Changes to tasks will appear here.</p>
  {/if}
</section>
