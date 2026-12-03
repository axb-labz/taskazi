import { describe, expect, it } from "vitest";
import { rescheduleToDay } from "./calendar-view";

describe("dropping a card on another day of the month", () => {
  it("moves its due date to that day", () => {
    const task = { id: "t1", title: "Launch", status: "ready", dueDate: "2026-11-10" };
    expect(rescheduleToDay(task as never, "2026-11-13")).toEqual({ dueDate: "2026-11-13" });
  });

  it("moves a card with a start date along with its due date, keeping its length", () => {
    const task = { id: "t1", title: "Launch", status: "ready", startDate: "2026-11-08", dueDate: "2026-11-10" };
    expect(rescheduleToDay(task as never, "2026-11-13")).toEqual({ startDate: "2026-11-11", dueDate: "2026-11-13" });
  });

  it("does nothing when the card lands on its own day, or has no due date", () => {
    expect(rescheduleToDay({ id: "t1", title: "Launch", status: "ready", dueDate: "2026-11-10" } as never, "2026-11-10")).toBeNull();
    expect(rescheduleToDay({ id: "t1", title: "Launch", status: "ready" } as never, "2026-11-13")).toBeNull();
  });
});
