// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CalendarMonth from "./CalendarMonth.svelte";
import type { CalendarTask } from "../../lib/calendar/calendar-view";

afterEach(cleanup);

const day = { date: "2026-11-27", dayNumber: 27, month: "Nov", weekday: "Fri", isToday: false, isWeekend: false, isWeekStart: false };
const task = (id: string) => ({ id, title: `Task ${id}`, status: "ready" }) as unknown as CalendarTask;

describe("CalendarMonth", () => {
  it("labels each day drop target as a group", () => {
    const { getByRole } = render(CalendarMonth, { props: { cells: [{ day: day as never, tasks: [] }] } });
    expect(getByRole("group", { name: "Day Nov 27" })).toBeTruthy();
  });

  it("adds a task on a day when its number is pressed", async () => {
    const onCreateOn = vi.fn();
    const { getByRole } = render(CalendarMonth, { props: { cells: [{ day: day as never, tasks: [] }], onCreateOn } });
    await fireEvent.click(getByRole("button", { name: "Add a task due Nov 27" }));
    expect(onCreateOn).toHaveBeenCalledWith("2026-11-27");
  });

  it("shows three tasks and sends the rest to the agenda", async () => {
    const onShowAgenda = vi.fn();
    const { getByRole } = render(CalendarMonth, {
      props: { cells: [{ day: day as never, tasks: [task("a"), task("b"), task("c"), task("d")] }], onShowAgenda },
    });
    await fireEvent.click(getByRole("button", { name: "+1 more" }));
    expect(onShowAgenda).toHaveBeenCalledTimes(1);
  });

  it("moves a card to the day it is dropped on", async () => {
    const onMove = vi.fn();
    const transfer = { setData: vi.fn(), getData: vi.fn(() => "a"), effectAllowed: "", dropEffect: "" };
    const next = { ...day, date: "2026-11-28", dayNumber: 28 };
    const { getByRole, container } = render(CalendarMonth, {
      props: {
        cells: [
          { day: day as never, tasks: [task("a")] },
          { day: next as never, tasks: [] },
        ],
        onMove,
      },
    });
    await fireEvent.dragStart(getByRole("button", { name: "Task a" }), { dataTransfer: transfer });
    const target = container.querySelectorAll(".month-day")[1];
    await fireEvent.dragOver(target, { dataTransfer: transfer });
    expect(target.classList.contains("is-drop-target")).toBe(true);
    await fireEvent.dragLeave(target, { dataTransfer: transfer });
    expect(target.classList.contains("is-drop-target")).toBe(false);
    await fireEvent.drop(target, { dataTransfer: transfer });
    expect(onMove).toHaveBeenCalledWith("a", "2026-11-28");
  });

  it("outlines a card in the colour it was made with, and leaves a card with no colour alone", () => {
    const coloured = { ...task("a"), color: "blue" } as unknown as CalendarTask;
    const { getByRole } = render(CalendarMonth, { props: { cells: [{ day: day as never, tasks: [coloured, task("b")] }] } });
    expect(getByRole("button", { name: "Task a" }).style.getPropertyValue("--task-hue")).toBe("var(--tz-hue-blue)");
    expect(getByRole("button", { name: "Task b" }).style.getPropertyValue("--task-hue")).toBe("");
  });
});
