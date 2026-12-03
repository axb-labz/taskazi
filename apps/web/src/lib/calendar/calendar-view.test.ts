import { describe, expect, it } from "vitest";
import {
  barFor,
  columnOf,
  describeReschedule,
  ganttRange,
  ganttRows,
  isOnCalendar,
  isoWeek,
  keyToReschedule,
  reschedule,
  sidebarSummary,
  slotsFor,
  toneOf,
  weekSegments,
  type CalendarTask,
} from "./calendar-view";

const task = (id: string, extra: Partial<CalendarTask> = {}): CalendarTask => ({
  id,
  title: `Task ${id}`,
  status: "ready",
  priority: "normal",
  ...extra,
});

describe("gantt range", () => {
  it("starts on the Sunday of the current week and marks today and weekends", () => {
    const range = ganttRange("2026-11-24");
    expect(range.start).toBe("2026-11-22");
    expect(range.end).toBe("2026-12-19");
    expect(range.days).toHaveLength(28);
    expect(range.days.find((day) => day.isToday)?.date).toBe("2026-11-24");
    expect(
      range.days
        .filter((day) => day.isWeekend)
        .map((day) => day.date)
        .slice(0, 2),
    ).toEqual(["2026-11-22", "2026-11-28"]);
  });

  it("shifts by whole weeks", () => {
    expect(ganttRange("2026-11-24", 1).start).toBe("2026-11-29");
    expect(ganttRange("2026-11-24", -1).start).toBe("2026-11-15");
  });
});

describe("gantt bars", () => {
  const range = ganttRange("2026-11-24");

  it("spans from start to due date inside the visible range", () => {
    expect(barFor(task("a", { startDate: "2026-11-25", dueDate: "2026-11-27" }), range, "2026-11-24")).toMatchObject({
      from: 3,
      span: 3,
      milestone: false,
      clippedStart: false,
      clippedEnd: false,
    });
  });

  it("draws a task with only a due date as a one-day milestone", () => {
    expect(barFor(task("m", { dueDate: "2026-12-05" }), range, "2026-11-24")).toMatchObject({ from: 13, span: 1, milestone: true });
  });

  it("clips bars that run past either edge of the range", () => {
    expect(barFor(task("c", { startDate: "2026-11-10", dueDate: "2026-11-30" }), range, "2026-11-24")).toMatchObject({
      from: 0,
      span: 9,
      clippedStart: true,
      clippedEnd: false,
    });
    expect(barFor(task("d", { startDate: "2026-12-15", dueDate: "2027-01-10" }), range, "2026-11-24")).toMatchObject({
      from: 23,
      span: 5,
      clippedEnd: true,
    });
  });

  it("leaves out unscheduled tasks, and tasks that start after the range", () => {
    expect(barFor(task("u"), range, "2026-11-24")).toBeNull();
    expect(barFor(task("later", { dueDate: "2027-01-09" }), range, "2026-11-24")).toBeNull();
    expect(ganttRows([task("u"), task("in", { dueDate: "2026-11-25" })], range, "2026-11-24").map((bar) => bar.task.id)).toEqual(["in"]);
  });

  it("marks active work that finished before the range as carried, and drops finished work", () => {
    expect(barFor(task("late", { dueDate: "2026-10-01" }), range, "2026-11-24")).toMatchObject({
      from: 0,
      span: 1,
      carried: true,
      tone: "overdue",
    });
    expect(barFor(task("old", { status: "done", dueDate: "2026-10-01" }), range, "2026-11-24")).toBeNull();
    expect(barFor(task("gone", { status: "discarded", dueDate: "2026-10-01" }), range, "2026-11-24")).toBeNull();
  });

  it("chooses a tone that tells the states apart", () => {
    expect(toneOf(task("x", { status: "done" }), "2026-11-24")).toBe("done");
    expect(toneOf(task("x", { blocker: "Waiting" }), "2026-11-24")).toBe("blocked");
    expect(toneOf(task("x", { dueDate: "2026-11-20" }), "2026-11-24")).toBe("overdue");
    expect(toneOf(task("x", { status: "in_progress" }), "2026-11-24")).toBe("progress");
    expect(toneOf(task("x", { status: "review" }), "2026-11-24")).toBe("review");
    expect(toneOf(task("x", { status: "inbox" }), "2026-11-24")).toBe("planned");
    expect(toneOf(task("x"), "2026-11-24")).toBe("ready");
  });
});

describe("dragging a bar", () => {
  const bar = task("b", { startDate: "2026-11-25", dueDate: "2026-11-27" });

  it("moves both dates and keeps the length", () => {
    expect(reschedule(bar, "move", 3)).toEqual({ startDate: "2026-11-28", dueDate: "2026-11-30" });
  });

  it("changes one edge at a time and never crosses the other", () => {
    expect(reschedule(bar, "start", 1)).toEqual({ startDate: "2026-11-26" });
    expect(reschedule(bar, "start", 5)).toBeNull();
    expect(reschedule(bar, "end", -1)).toEqual({ dueDate: "2026-11-26" });
    expect(reschedule(bar, "end", -3)).toBeNull();
  });

  it("moves a milestone by its due date only, and moves completed work like any other", () => {
    expect(reschedule(task("m", { dueDate: "2026-12-05" }), "move", 2)).toEqual({ dueDate: "2026-12-07" });
    expect(reschedule(task("m", { dueDate: "2026-12-05" }), "start", 2)).toBeNull();
    expect(reschedule({ ...bar, status: "done" }, "move", 1)).toEqual({ startDate: "2026-11-26", dueDate: "2026-11-28" });
  });
});

describe("moving a bar from the keyboard", () => {
  it("maps arrows to a one-day move, Shift to the start edge and Ctrl+Shift to the end edge", () => {
    const keys = (shift = false, mod = false, alt = false) => ({ shift, mod, alt });
    expect(keyToReschedule("ArrowRight", keys())).toEqual({ mode: "move", days: 1 });
    expect(keyToReschedule("ArrowLeft", keys())).toEqual({ mode: "move", days: -1 });
    expect(keyToReschedule("ArrowRight", keys(true))).toEqual({ mode: "start", days: 1 });
    expect(keyToReschedule("ArrowLeft", keys(true))).toEqual({ mode: "start", days: -1 });
    expect(keyToReschedule("ArrowRight", keys(true, true))).toEqual({ mode: "end", days: 1 });
    expect(keyToReschedule("ArrowLeft", keys(true, true))).toEqual({ mode: "end", days: -1 });
  });

  it("ignores vertical arrows, other keys, and any Alt combination, which the browser keeps for navigation", () => {
    const keys = (shift = false, mod = false, alt = false) => ({ shift, mod, alt });
    expect(keyToReschedule("ArrowUp", keys())).toBeNull();
    expect(keyToReschedule("ArrowDown", keys(true))).toBeNull();
    expect(keyToReschedule("Enter", keys())).toBeNull();
    expect(keyToReschedule("ArrowRight", keys(false, false, true))).toBeNull();
    expect(keyToReschedule("ArrowLeft", keys(true, true, true))).toBeNull();
  });

  it("says the dates the move leaves the task on", () => {
    const bar = task("b", { startDate: "2026-11-25", dueDate: "2026-11-27" });
    expect(describeReschedule(bar, { startDate: "2026-11-26", dueDate: "2026-11-28" }, "en-GB")).toBe("Moved to 26 Nov – 28 Nov");
    expect(describeReschedule(bar, { startDate: "2026-11-26" }, "en-GB")).toBe("Start moved to 26 Nov – 27 Nov");
    expect(describeReschedule(bar, { dueDate: "2026-11-28" }, "en-GB")).toBe("Due moved to 25 Nov – 28 Nov");
  });

  it("gives one date for a milestone, and for a range that starts and ends on the same day", () => {
    expect(describeReschedule(task("m", { dueDate: "2026-12-05" }), { dueDate: "2026-12-06" }, "en-GB")).toBe("Moved to 6 Dec");
    expect(describeReschedule(task("s", { startDate: "2026-12-05", dueDate: "2026-12-07" }), { startDate: "2026-12-07" }, "en-GB")).toBe(
      "Start moved to 7 Dec",
    );
  });
});

describe("sidebar summary", () => {
  const today = "2026-11-24";
  const tasks: CalendarTask[] = [
    task("late", { dueDate: "2026-11-20", status: "in_progress" }),
    task("soon", { dueDate: "2026-11-25", startDate: "2026-11-23" }),
    task("blocked", { status: "inbox", dueDate: "2026-12-01", blocker: "Waiting for keys" }),
    task("loose"),
    task("shipped", { status: "done", dueDate: "2026-11-22", events: [{ kind: "done", at: "2026-11-22T10:00:00.000Z" }] }),
    task("dropped", { status: "discarded", dueDate: "2026-11-21" }),
  ];

  it("counts what needs attention at a glance", () => {
    const summary = sidebarSummary(tasks, today);

    expect(summary).toMatchObject({ overdue: 1, dueSoon: 1, blocked: 1, inProgress: 1, unscheduled: 1, completedWeek: 1, totalActive: 4 });
  });

  it("reports where the active work sits, in board order", () => {
    expect(sidebarSummary(tasks, today).columns.map((column) => [column.label, column.count])).toEqual(
      [
        ["To do", 0],
        ["Ready", 2],
        ["In progress", 1],
        ["Blocked", 1],
        ["Review", 0],
      ].map(([label, count]) => [label, count]),
    );
  });
});

describe("week numbers", () => {
  it("numbers weeks the ISO way", () => {
    expect(isoWeek("2026-11-23")).toBe(48);
    expect(isoWeek("2026-11-30")).toBe(49);
    expect(isoWeek("2027-01-04")).toBe(1);
  });
});

describe("timeline columns and year bands", () => {
  it("adds a year band in front of 1 January and keeps every day in its column", () => {
    const range = ganttRange("2026-12-28", 0, 4);
    const slots = slotsFor(range.days);
    expect(slots.filter((slot) => slot.kind === "year")).toEqual([{ kind: "year", year: 2027 }]);
    expect(columnOf(slots, 0)).toBe(2);
    expect(columnOf(slots, 3)).toBe(5);
    expect(slots[5]).toEqual({ kind: "year", year: 2027 });
    expect(columnOf(slots, 5)).toBe(8);
  });

  it("adds no band when the range stays inside one year", () => {
    expect(slotsFor(ganttRange("2026-11-24").days).some((slot) => slot.kind === "year")).toBe(false);
  });

  it("splits a week around the year band and labels only the week's first part", () => {
    const range = ganttRange("2026-12-28", 0, 1);
    const segments = weekSegments(slotsFor(range.days));
    expect(segments).toEqual([
      { col: 2, span: 5, label: "Week 53" },
      { col: 8, span: 2, label: "" },
    ]);
  });
});

describe("what the calendar shows", () => {
  it("leaves out discarded work", () => {
    const range = ganttRange("2026-11-24");
    const dated = { startDate: "2026-11-25", dueDate: "2026-11-27" };
    expect(barFor(task("gone", { ...dated, status: "discarded" }), range, "2026-11-24")).toBeNull();
    expect(isOnCalendar(task("ok", { status: "ready" }))).toBe(true);
  });
});
