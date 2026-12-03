<script lang="ts">
  import HomeStats from "../components/home/HomeStats.svelte";
  import HomeWeek from "../components/home/HomeWeek.svelte";
  import HomeActivity from "../components/home/HomeActivity.svelte";
  import "../styles/pages/home.css";
  import { clock, dateOf, localDate, shortDate } from "../lib/shared/dates";
  import { addDays, daysBetween } from "../lib/calendar/calendar-view";
  import { inProgress, nextSevenDays, overdueTasks, readyTasks, recentChanges, summarize, type HomeTask } from "../lib/home/home-view";
  import { colourVar } from "../lib/tasks/task-colour";

  export let projectName = "";
  export let projectDescription = "";
  export let tasks: HomeTask[] = [];
  export let apiState: "unknown" | "available" | "unavailable" = "unknown";
  export let onTaskSelect: (taskId: string) => void = () => {};
  export let onCreateTask: () => void = () => {};
  export let onOpenView: (view: "board" | "list" | "calendar") => void = () => {};

  const LIST_LIMIT = 6;
  const RECENT_LIMIT = 5;
  const WEEK_DAYS = 7;

  $: dateLine = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    dateOf($clock),
  );
  $: today = $clock;
  $: summary = summarize(tasks, today);
  $: late = overdueTasks(tasks, today);
  $: days = nextSevenDays(tasks, today);
  $: week = Array.from({ length: WEEK_DAYS }, (_, offset) => {
    const date = addDays(today, offset);
    return { date, tasks: days.find((group) => group.date === date)?.tasks ?? [] };
  });

  $: columns = [
    { key: "late", tasks: late, isLate: true, isToday: false },
    ...week.map((day) => ({ key: day.date, tasks: day.tasks, isLate: false, isToday: day.date === today })),
  ];
  $: moving = inProgress(tasks);
  $: upNext = readyTasks(tasks);
  $: changes = recentChanges(tasks, RECENT_LIMIT);
  $: stats = [
    { label: "Overdue", value: summary.overdue, alert: summary.overdue > 0, view: "list" as const, hue: colourVar("orange") },
    { label: "Blocked", value: summary.blocked, alert: summary.blocked > 0, view: "board" as const, hue: colourVar("red") },
    { label: "Due in 7 days", value: summary.dueThisWeek, alert: false, view: "calendar" as const, hue: colourVar("blue") },
    { label: "Done this week", value: summary.doneThisWeek, alert: false, view: "list" as const, hue: colourVar("green") },
  ];

  function percentDone(done: number, total: number) {
    return Math.round((done / total) * 100);
  }
</script>

<section class="home" aria-label="Home">
  <div class="home-masthead">
    <div class="home-title">
      <p class="home-kicker">{dateLine}</p>
      <h1>{projectName || "Your project"}</h1>
      {#if projectDescription}<p class="home-description">{projectDescription}</p>{/if}
    </div>
    <div class="home-actions">
      <button type="button" class="home-btn is-primary" on:click={onCreateTask}>New task</button>
      <button type="button" class="home-btn" on:click={() => onOpenView("board")}>Open board</button>
    </div>
  </div>

  {#if apiState === "unavailable"}
    <p class="home-alert" role="alert">The Taskazi API is unavailable. Start the local server, then reload.</p>
  {/if}

  <HomeStats {stats} {onOpenView} />

  {#if summary.active === 0}
    <section class="home-start" aria-labelledby="start-title">
      <img class="home-start-mark" src="/brand/taskazi-small.svg" alt="" aria-hidden="true" />
      <div class="home-start-copy">
        <h2 id="start-title">Start with one task</h2>
        <p>Give it a title and a due date. It will show up on the calendar, the board and this page.</p>
        <button type="button" class="home-btn is-primary" on:click={onCreateTask}>New task</button>
      </div>
      <ol class="home-steps">
        <li>
          <span class="home-step-number">1</span>
          <div>
            <strong>Capture</strong>
            <p>Write down one piece of work you want finished.</p>
          </div>
        </li>
        <li>
          <span class="home-step-number">2</span>
          <div>
            <strong>Schedule</strong>
            <p>Add a start and due date so it has a place in the week.</p>
          </div>
        </li>
        <li>
          <span class="home-step-number">3</span>
          <div>
            <strong>Finish</strong>
            <p>Move it across the board as you work, then mark it done.</p>
          </div>
        </li>
      </ol>
    </section>
  {:else}
    <HomeWeek {columns} {today} {onTaskSelect} {onOpenView} />

    <div class="home-pair">
      <div class="home-stack">
        <section class="home-panel" aria-labelledby="moving-title">
          <div class="home-panel-head">
            <h2 id="moving-title">In progress</h2>
            <span class="home-count">{moving.length}</span>
          </div>
          {#if moving.length}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex: a focusable scroll region lets keyboard users scroll the rail -->
            <div class="home-rail" role="region" aria-label="In progress tasks" tabindex="0">
              <ul class="home-cards">
                {#each moving.slice(0, LIST_LIMIT) as item (item.id)}
                  <li>
                    <button type="button" class="home-work" on:click={() => onTaskSelect(item.id)}>
                      <strong>
                        {#if item.color}<span class="home-colour" style={`--hue:${colourVar(item.color)};`} aria-hidden="true"
                          ></span>{/if}{item.title}
                      </strong>
                      {#if item.total}
                        <span class="home-progress" role="img" aria-label={`${item.done} of ${item.total} checklist items done`}>
                          <span style="width: {percentDone(item.done, item.total)}%"></span>
                        </span>
                        <small>{item.done} of {item.total} done</small>
                      {/if}
                      {#if item.next}<small class="home-work-next">Next: {item.next}</small>{/if}
                      <small class:is-late={item.dueDate !== undefined && item.dueDate < today}>
                        {item.dueDate
                          ? item.dueDate < today
                            ? `Due ${shortDate(item.dueDate)}, late`
                            : `Due ${shortDate(item.dueDate)}`
                          : "No due date"}
                      </small>
                    </button>
                  </li>
                {/each}
              </ul>
            </div>
          {:else}
            <p class="home-quiet">Nothing is in progress yet. Move a task into In progress when you start it.</p>
          {/if}
        </section>

        <section class="home-panel" aria-labelledby="next-title">
          <div class="home-panel-head">
            <h2 id="next-title">Up next</h2>
            <span class="home-count">{upNext.length}</span>
          </div>
          {#if upNext.length}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex: a focusable scroll region lets keyboard users scroll the rail -->
            <div class="home-rail" role="region" aria-label="Up next tasks" tabindex="0">
              <ul class="home-next">
                {#each upNext as item (item.id)}
                  <li>
                    <button type="button" class="home-next-row" on:click={() => onTaskSelect(item.id)}>
                      <span class="home-next-title">
                        {#if item.color}<span class="home-colour" style={`--hue:${colourVar(item.color)};`} aria-hidden="true"
                          ></span>{/if}{item.title}
                      </span>
                      <span class="home-next-meta">
                        {#if item.priority === "urgent" || item.priority === "high"}<span class:is-urgent={item.priority === "urgent"}>
                            {item.priority === "urgent" ? "Urgent" : "High"}
                          </span>{/if}
                        {#if item.dueDate}<span>Due {shortDate(item.dueDate)}</span>{/if}
                      </span>
                    </button>
                  </li>
                {/each}
              </ul>
            </div>
          {:else}
            <p class="home-quiet">Nothing is ready. Move a task into Ready when it can be started.</p>
          {/if}
        </section>
      </div>

      <HomeActivity {changes} {today} {onTaskSelect} />
    </div>
  {/if}
</section>
