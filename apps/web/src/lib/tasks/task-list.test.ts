import { describe, expect, it } from "vitest";
import { countByColumn, dueText, filterByColumn, sortTasks, taskListSections, type TaskListTask } from "./task-list";

const task = (id: string, extra: Partial<TaskListTask> = {}): TaskListTask => ({
  id,
  title: `Task ${id}`,
  status: "ready",
  priority: "normal",
  ...extra,
});

describe("task list columns", () => {
  it("uses the board's columns in workflow order", () => {
    expect(taskListSections.map(({ status, label }) => [status, label])).toEqual([
      ["inbox", "To do"],
      ["ready", "Ready"],
      ["in_progress", "In progress"],
      ["blocked", "Blocked"],
      ["review", "Review"],
      ["done", "Done"],
      ["discarded", "Discarded"],
    ]);
  });

  it("counts tasks per column, with a blocked inbox task counted as Blocked", () => {
    const counts = countByColumn([
      task("a"),
      task("b", { status: "inbox", blocker: "Waiting" }),
      task("c", { status: "inbox" }),
      task("d", { status: "done" }),
    ]);
    expect(counts).toMatchObject({ ready: 1, blocked: 1, inbox: 1, done: 1, review: 0 });
  });

  it("filters to one column, or keeps everything for 'all'", () => {
    const tasks = [task("a"), task("b", { status: "done" })];
    expect(filterByColumn(tasks, "done").map((item) => item.id)).toEqual(["b"]);
    expect(filterByColumn(tasks, "all")).toHaveLength(2);
  });
});

describe("sorting the list", () => {
  const order = [
    task("late", { dueDate: "2026-12-01" }),
    task("soon", { dueDate: "2026-11-25" }),
    task("none"),
    task("early", { dueDate: "2026-11-20" }),
  ];

  it("sorts by due date both ways, with undated tasks always last", () => {
    expect(sortTasks(order, { key: "due", dir: "asc" }).map((item) => item.id)).toEqual(["early", "soon", "late", "none"]);
    expect(sortTasks(order, { key: "due", dir: "desc" }).map((item) => item.id)).toEqual(["late", "soon", "early", "none"]);
  });

  it("sorts by priority, most urgent first when ascending", () => {
    const tasks = [task("low", { priority: "low" }), task("urgent", { priority: "urgent" }), task("normal")];
    expect(sortTasks(tasks, { key: "priority", dir: "asc" }).map((item) => item.id)).toEqual(["urgent", "normal", "low"]);
  });

  it("sorts by status in board order, and breaks ties on title", () => {
    const tasks = [task("done", { status: "done" }), task("b", { status: "ready" }), task("a", { status: "ready" })];
    expect(sortTasks(tasks, { key: "status", dir: "asc" }).map((item) => item.id)).toEqual(["a", "b", "done"]);
  });
});

describe("due date wording", () => {
  const today = "2026-11-24";

  it("says how late, how soon, or the date", () => {
    expect(dueText("2026-11-20", today)).toEqual({ text: "4 days late", late: true });
    expect(dueText("2026-11-23", today)).toEqual({ text: "Yesterday", late: true });
    expect(dueText("2026-11-24", today)).toEqual({ text: "Today", late: false });
    expect(dueText("2026-11-25", today)).toEqual({ text: "Tomorrow", late: false });
    expect(dueText("2026-11-28", today)).toEqual({ text: "In 4 days", late: false });
    expect(dueText(undefined, today)).toEqual({ text: "No due date", late: false });
    expect(dueText("2026-12-09", today).late).toBe(false);
  });
});
