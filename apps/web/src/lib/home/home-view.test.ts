import { describe, expect, it } from "vitest";
import { bylineOf, inProgress, nextSevenDays, overdueTasks, readyTasks, recentChanges, summarize, type HomeTask } from "./home-view";

const today = "2026-11-24";
const task = (id: string, extra: Partial<HomeTask> = {}): HomeTask => ({
  id,
  title: `Task ${id}`,
  status: "ready",
  priority: "normal",
  ...extra,
});

const tasks: HomeTask[] = [
  task("late", { status: "in_progress", dueDate: "2026-11-20" }),
  task("blocked", { status: "inbox", blocker: "Waiting for keys", dueDate: "2026-11-30" }),
  task("review", { status: "review", dueDate: "2026-11-24" }),
  task("soon", { dueDate: "2026-11-26", checklist: ["a", { checked: true }] }),
  task("later", { dueDate: "2026-12-20" }),
  task("shipped", { status: "done", events: [{ actor: "human", kind: "done", text: "Marked done", at: "2026-11-22T09:00:00.000Z" }] }),
  task("dropped", { status: "discarded", dueDate: "2026-11-25" }),
];

describe("home summary", () => {
  it("counts what needs attention and what moved this week", () => {
    expect(summarize(tasks, today)).toEqual({ active: 5, overdue: 1, dueThisWeek: 3, blocked: 1, inProgress: 1, doneThisWeek: 1 });
  });

  it("counts nothing as needing attention when there are no tasks", () => {
    expect(summarize([], today)).toEqual({ active: 0, overdue: 0, dueThisWeek: 0, blocked: 0, inProgress: 0, doneThisWeek: 0 });
  });
});

describe("overdue tasks", () => {
  it("lists open tasks past their due date, oldest first, and leaves out closed work", () => {
    const late = overdueTasks([...tasks, task("older", { dueDate: "2026-11-01" })], today);
    expect(late.map((item) => item.id)).toEqual(["older", "late"]);
  });
});

describe("next seven days", () => {
  it("groups open work due today through six days ahead, including blocked work, and leaves out overdue and later work", () => {
    expect(nextSevenDays(tasks, today).map((group) => [group.date, group.tasks.map((item) => item.id)])).toEqual([
      ["2026-11-24", ["review"]],
      ["2026-11-26", ["soon"]],
      ["2026-11-30", ["blocked"]],
    ]);
  });
});

describe("in progress", () => {
  it("shows checklist progress for work in progress", () => {
    expect(inProgress(tasks)).toEqual([
      { id: "late", title: "Task late", dueDate: "2026-11-20", done: 0, total: 0, priority: "normal", color: null },
    ]);
    expect(inProgress([task("list", { status: "in_progress", checklist: ["a", { checked: true }] })])[0]).toMatchObject({
      done: 1,
      total: 2,
    });
  });

  it("names the next open checklist item, and nothing when every item is done", () => {
    const [next] = inProgress([
      task("next", {
        status: "in_progress",
        checklist: [
          { checked: true, text: "Define events" },
          { checked: false, text: "Wire tracking" },
        ],
      }),
    ]);
    expect(next.next).toBe("Wire tracking");
    const [done] = inProgress([task("done", { status: "in_progress", checklist: [{ checked: true, text: "Only item" }] })]);
    expect(done.next).toBeUndefined();
  });
});

describe("up next", () => {
  it("lists ready tasks, most urgent first, then by due date, and leaves out blocked and started work", () => {
    const ready = readyTasks([
      task("plain", { status: "ready", priority: "normal", dueDate: "2026-11-01" }),
      task("urgent", { status: "ready", priority: "urgent", dueDate: "2026-12-01" }),
      task("high-soon", { status: "ready", priority: "high", dueDate: "2026-11-20" }),
      task("high-later", { status: "ready", priority: "high", dueDate: "2026-11-30" }),
      task("stuck", { status: "inbox", blocker: "Waiting", priority: "urgent" }),
      task("started", { status: "in_progress", priority: "urgent" }),
    ]);
    expect(ready.map((item) => item.id)).toEqual(["urgent", "high-soon", "high-later", "plain"]);
  });
});

describe("recent changes", () => {
  it("keeps the latest meaningful change per task and drops field edits", () => {
    const changed = [
      task("a", {
        events: [
          { actor: "human", kind: "moved", text: "Moved to review", at: "2026-11-23T10:00:00.000Z" },
          { actor: "human", kind: "moved", text: "Moved to ready", at: "2026-11-22T10:00:00.000Z" },
          { actor: "human", kind: "edited", text: "Task details updated", at: "2026-11-24T08:00:00.000Z" },
        ],
      }),
      task("b", { events: [{ actor: "human", kind: "submitted", text: "Evidence submitted for review", at: "2026-11-24T09:00:00.000Z" }] }),
    ];
    expect(recentChanges(changed)).toEqual([
      {
        taskId: "b",
        title: "Task b",
        kind: "submitted",
        label: "Submitted for review",
        detail: "Evidence submitted for review",
        byline: "",
        at: "2026-11-24T09:00:00.000Z",
      },
      {
        taskId: "a",
        title: "Task a",
        kind: "moved",
        label: "Moved",
        detail: "Moved to review",
        byline: "",
        at: "2026-11-23T10:00:00.000Z",
      },
    ]);
  });

  it("says which agent made a change, and shows its progress note", () => {
    const changed = [
      task("c", { events: [{ actor: "agent:Claude Code", kind: "progress", text: "Login form drafted", at: "2026-11-24T10:00:00.000Z" }] }),
      task("d", { events: [{ actor: "agent", kind: "moved", text: "Moved to ready", at: "2026-11-24T11:00:00.000Z" }] }),
    ];
    const [moved, progress] = recentChanges(changed);
    expect(progress).toMatchObject({ byline: "Claude Code", detail: "Login form drafted", label: "Progress note" });
    expect(moved).toMatchObject({ byline: "Agent" });
  });
});

describe("bylineOf", () => {
  it("names an agent and leaves a person unnamed", () => {
    expect(bylineOf("agent:Codex")).toBe("Codex");
    expect(bylineOf("agent")).toBe("Agent");
    expect(bylineOf("human")).toBe("");
  });
});
