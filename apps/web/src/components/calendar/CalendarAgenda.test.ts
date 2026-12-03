// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CalendarAgenda from "./CalendarAgenda.svelte";
import type { CalendarTask } from "../../lib/calendar/calendar-view";

afterEach(cleanup);

const tasks = [
  { id: "t1", title: "Ship the pricing page", status: "ready", dueDate: "2026-11-27" },
  { id: "t2", title: "Review copy", status: "ready", dueDate: "2026-11-27", blocker: "Waiting on legal" },
] as unknown as CalendarTask[];

describe("CalendarAgenda", () => {
  it("labels each day drop target as a group", () => {
    const { getByRole } = render(CalendarAgenda, { props: { tasks, from: "2026-11-26", today: "2026-11-26" } });
    expect(getByRole("group", { name: "Day Nov 27" })).toBeTruthy();
  });

  it("lists tasks under their due day, flags blocked ones, and opens a task on click", async () => {
    const onTaskSelect = vi.fn();
    const { getByRole, getByText } = render(CalendarAgenda, { props: { tasks, from: "2026-11-26", today: "2026-11-26", onTaskSelect } });
    expect(getByText("Blocked")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: /Ship the pricing page/ }));
    expect(onTaskSelect).toHaveBeenCalledWith("t1");
  });

  it("explains an empty agenda", () => {
    const { getByText } = render(CalendarAgenda, { props: { tasks: [], from: "2026-11-26", today: "2026-11-26" } });
    expect(getByText("No upcoming tasks.")).toBeTruthy();
  });

  it("moves a card to the day it is dropped on, and offers every day of the window while a card is held", async () => {
    const onMove = vi.fn();
    const transfer = { setData: vi.fn(), getData: vi.fn(() => "t1"), effectAllowed: "", dropEffect: "" };
    const { getByRole, container } = render(CalendarAgenda, { props: { tasks, from: "2026-11-26", today: "2026-11-26", onMove } });
    const card = getByRole("button", { name: /Ship the pricing page/ });
    await fireEvent.dragStart(card, { dataTransfer: transfer });
    expect(container.querySelectorAll(".agenda-day")).toHaveLength(28);
    const target = container.querySelectorAll(".agenda-day")[2];
    await fireEvent.dragOver(target, { dataTransfer: transfer });
    expect(target.classList.contains("is-drop-target")).toBe(true);
    await fireEvent.dragLeave(target, { dataTransfer: transfer });
    expect(target.classList.contains("is-drop-target")).toBe(false);
    await fireEvent.drop(target, { dataTransfer: transfer });
    expect(onMove).toHaveBeenCalledWith("t1", "2026-11-28");
  });
});
