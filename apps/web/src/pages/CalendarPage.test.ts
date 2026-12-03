// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CalendarPage from "./CalendarPage.svelte";
import { ganttRange, type CalendarTask } from "../lib/calendar/calendar-view";

afterEach(cleanup);

function localIso(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function renderTimeline(props: {
  projectName: string;
  tasks: CalendarTask[];
  onSchedule: (...args: unknown[]) => void;
  onTaskSelect?: (taskId: string) => void;
}) {
  const result = render(CalendarPage, { props });
  await fireEvent.change(result.getByRole("combobox", { name: "Calendar view" }), { target: { value: "timeline" } });
  return result;
}

function pointer(
  element: EventTarget,
  type: "pointerdown" | "pointermove" | "pointerup" | "pointercancel",
  x: number,
  extra: Record<string, unknown> = {},
) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, button: 0 });
  for (const [key, value] of Object.entries({ pointerId: 1, pointerType: "mouse", ...extra })) Object.defineProperty(event, key, { value });
  element.dispatchEvent(event);
  return event;
}

describe("CalendarPage view", () => {
  it("opens on the month grid", () => {
    const { container } = render(CalendarPage, { props: { projectName: "Launch", tasks: [], onSchedule: vi.fn() } });
    expect(container.querySelector(".month")).not.toBeNull();
  });

  it("switches between month, timeline and agenda, and creates on a selected day", async () => {
    const onCreateOn = vi.fn();
    const { container, getByRole, getAllByRole } = render(CalendarPage, {
      props: { projectName: "Launch", tasks: [], onSchedule: vi.fn(), onCreateOn },
    });
    const view = getByRole("combobox", { name: "Calendar view" });
    await fireEvent.change(view, { target: { value: "timeline" } });
    expect(container.querySelector(".gantt")).not.toBeNull();
    await fireEvent.change(view, { target: { value: "agenda" } });
    expect(container.querySelector(".agenda")).not.toBeNull();
    await fireEvent.change(view, { target: { value: "month" } });
    expect(container.querySelector(".month")).not.toBeNull();
    await fireEvent.click(getAllByRole("button", { name: /Add a task due/ })[0]);
    expect(onCreateOn).toHaveBeenCalledWith(ganttRange(localIso(0)).start);
  });

  it("moves a dated task when dropped on another month day", async () => {
    const onSchedule = vi.fn();
    const today = localIso(0);
    const range = ganttRange(today);
    const dueDate = range.days[0].date;
    const nextDate = range.days[2].date;
    const tasks = [{ id: "t1", title: "Move me", status: "ready", priority: "normal", dueDate }];
    const transfer = { setData: vi.fn(), getData: vi.fn(() => "t1"), effectAllowed: "move" };
    const { container, getByRole } = render(CalendarPage, { props: { projectName: "Launch", tasks, onSchedule } });
    await fireEvent.dragStart(getByRole("button", { name: /Move me/ }), { dataTransfer: transfer });
    await fireEvent.drop(container.querySelectorAll(".month-day")[2], { dataTransfer: transfer });
    expect(onSchedule).toHaveBeenCalledWith("t1", { dueDate: nextDate });
  });

  it("moves the visible window earlier and later, and returns to today", async () => {
    const { getByRole, getByText } = render(CalendarPage, {
      props: { projectName: "Launch", tasks: [], onSchedule: vi.fn() },
    });
    const initial = getByText(/The week of/).textContent;
    await fireEvent.click(getByRole("button", { name: "Show earlier weeks" }));
    expect(getByText(/The week of/).textContent).not.toBe(initial);
    await fireEvent.click(getByRole("button", { name: "Today" }));
    expect(getByText(/The week of/).textContent).toBe(initial);
    await fireEvent.click(getByRole("button", { name: "Show later weeks" }));
    expect(getByText(/The week of/).textContent).not.toBe(initial);
  });

  it("opens a timeline bar by click or Enter and leaves Alt-arrow navigation alone", async () => {
    const onTaskSelect = vi.fn();
    const onSchedule = vi.fn();
    const tasks = [{ id: "t1", title: "Write the post", status: "ready", priority: "normal", dueDate: localIso(2) }];
    const { getByRole } = await renderTimeline({ projectName: "Launch", tasks, onSchedule, onTaskSelect });
    const bar = getByRole("button", { name: /Write the post/ });
    await fireEvent.click(bar);
    await fireEvent.keyDown(bar, { key: "Enter" });
    await fireEvent.keyDown(bar, { key: "ArrowLeft", altKey: true });
    expect(onTaskSelect).toHaveBeenCalledTimes(2);
    expect(onSchedule).not.toHaveBeenCalled();
  });
});

describe("CalendarPage keyboard", () => {
  it("moves the weeks along when a move takes a bar off the visible window", async () => {
    const onSchedule = vi.fn();
    const today = localIso(0);
    const range = ganttRange(today);

    const tasks = [{ id: "t1", title: "Last day task", status: "ready", priority: "normal", color: "blue", dueDate: range.end }];
    const { getByRole, container } = await renderTimeline({ projectName: "Launch", tasks, onSchedule });
    const heading = () => container.querySelector(".planner-head p")?.textContent;
    const before = heading();
    await fireEvent.keyDown(getByRole("button", { name: /Last day task/ }), { key: "ArrowRight" });
    expect(onSchedule).toHaveBeenCalled();
    expect(heading()).not.toBe(before);
  });

  it("moves a focused bar one day with the arrow keys, and reports the move", async () => {
    const onSchedule = vi.fn();
    const tasks = [
      {
        id: "t1",
        title: "Write the post",
        status: "ready",
        priority: "normal",
        color: "blue",
        startDate: localIso(1),
        dueDate: localIso(3),
      },
    ];
    const { getByRole } = await renderTimeline({ projectName: "Launch", tasks, onSchedule });
    const bar = getByRole("button", { name: /Write the post/ });
    await fireEvent.keyDown(bar, { key: "ArrowRight" });
    expect(onSchedule).toHaveBeenCalledWith("t1", { startDate: localIso(2), dueDate: localIso(4) });
  });

  it("changes only the end of a bar with Ctrl+Shift and the arrow keys", async () => {
    const onSchedule = vi.fn();
    const tasks = [
      {
        id: "t1",
        title: "Write the post",
        status: "ready",
        priority: "normal",
        color: "blue",
        startDate: localIso(1),
        dueDate: localIso(3),
      },
    ];
    const { getByRole } = await renderTimeline({ projectName: "Launch", tasks, onSchedule });
    await fireEvent.keyDown(getByRole("button", { name: /Write the post/ }), { key: "ArrowLeft", shiftKey: true, ctrlKey: true });
    expect(onSchedule).toHaveBeenCalledWith("t1", { dueDate: localIso(2) });
  });

  it("reschedules a pointer drag and suppresses the click that follows the drag", async () => {
    const onSchedule = vi.fn();
    const onTaskSelect = vi.fn();
    const tasks = [
      {
        id: "t1",
        title: "Drag the plan",
        status: "ready",
        priority: "normal",
        startDate: localIso(1),
        dueDate: localIso(3),
      },
    ];
    const { container, getByRole } = await renderTimeline({ projectName: "Launch", tasks, onSchedule, onTaskSelect });
    const cell = container.querySelector(".gantt-cell") as HTMLElement;
    vi.spyOn(cell, "getBoundingClientRect").mockReturnValue({ width: 28 } as DOMRect);
    const bar = getByRole("button", { name: /Drag the plan/ });
    pointer(bar, "pointerdown", 0);
    pointer(window, "pointermove", 28);
    pointer(window, "pointerup", 28);
    expect(onSchedule).toHaveBeenCalledWith("t1", { startDate: localIso(2), dueDate: localIso(4) });
    await fireEvent.click(bar);
    expect(onTaskSelect).not.toHaveBeenCalled();
  });

  it("does not reschedule when the browser cancels a drag or when a press is a right click", async () => {
    const onSchedule = vi.fn();
    const tasks = [
      {
        id: "t1",
        title: "Do not move",
        status: "ready",
        priority: "normal",
        startDate: localIso(1),
        dueDate: localIso(3),
      },
    ];
    const { getByRole } = await renderTimeline({ projectName: "Launch", tasks, onSchedule });
    const bar = getByRole("button", { name: /Do not move/ });
    pointer(bar, "pointerdown", 0, { button: 2 });
    pointer(bar, "pointerdown", 0);
    pointer(window, "pointermove", 56);
    pointer(window, "pointercancel", 56);
    expect(onSchedule).not.toHaveBeenCalled();
  });
});
