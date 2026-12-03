// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomeStats from "./HomeStats.svelte";
import HomeWeek from "./HomeWeek.svelte";
import HomeActivity from "./HomeActivity.svelte";

afterEach(cleanup);

describe("home components", () => {
  it("opens the view behind each summary card", async () => {
    const onOpenView = vi.fn();
    const stats = [{ label: "Overdue", value: 2, view: "list" as const, hue: "var(--tz-hue-orange)" }];
    const { getByRole } = render(HomeStats, { props: { stats, onOpenView } });
    await fireEvent.click(getByRole("button", { name: /Overdue/ }));
    expect(onOpenView).toHaveBeenCalledWith("list");
  });

  it("labels the late column and words each day, and opens a task from its day", async () => {
    const onTaskSelect = vi.fn();
    const columns = [
      { key: "late", tasks: [{ id: "x", title: "Overdue item", dueDate: "2026-11-20" }], isLate: true, isToday: false },
      { key: "2026-11-26", tasks: [{ id: "y", title: "Due today" }], isLate: false, isToday: true },
    ];
    const { getByText, getByRole } = render(HomeWeek, { props: { columns, today: "2026-11-26", onTaskSelect } });
    expect(getByText("Late")).toBeTruthy();
    expect(getByText("Today")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: /Due today/ }));
    expect(onTaskSelect).toHaveBeenCalledWith("y");
  });

  it("lists recent changes with their kind and opens the task", async () => {
    const onTaskSelect = vi.fn();
    const changes = [
      { taskId: "z", title: "Shipped", kind: "done", label: "Completed", detail: "", byline: "", at: "2026-11-26T12:00:00" },
    ];
    const { getByText, getByRole } = render(HomeActivity, { props: { changes, today: "2026-11-26", onTaskSelect } });
    expect(getByText("Completed · Today")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: /Shipped/ }));
    expect(onTaskSelect).toHaveBeenCalledWith("z");
  });

  it("names the agent that made a change beside it", () => {
    const changes = [
      {
        taskId: "y",
        title: "Login page",
        kind: "progress",
        label: "Progress note",
        detail: "Form drafted",
        byline: "Claude Code",
        at: "2026-11-26T12:00:00",
      },
    ];
    const { getByText } = render(HomeActivity, { props: { changes, today: "2026-11-26", onTaskSelect: vi.fn() } });
    expect(getByText("Progress note · Today · by Claude Code")).toBeTruthy();
    expect(getByText("Form drafted")).toBeTruthy();
  });
});
