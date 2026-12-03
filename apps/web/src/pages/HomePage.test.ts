// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import HomePage from "./HomePage.svelte";
import type { HomeTask } from "../lib/home/home-view";

afterEach(cleanup);

function localDateAt(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const task = (id: string, title: string, status: string, fields: Partial<HomeTask> = {}): HomeTask => ({
  id,
  title,
  status,
  priority: "normal",
  ...fields,
});

describe("HomePage", () => {
  it("shows the API warning and the first-task guide when the project is empty", async () => {
    const onCreateTask = vi.fn();
    const onOpenView = vi.fn();
    const { getByRole, getAllByRole, getByText } = render(HomePage, {
      props: { projectName: "Pilot", projectDescription: "", tasks: [], apiState: "unavailable", onCreateTask, onOpenView },
    });

    expect(getByRole("alert").textContent).toContain("The Taskazi API is unavailable");
    expect(getByRole("heading", { name: "Pilot" })).toBeTruthy();
    expect(getByRole("heading", { name: "Start with one task" })).toBeTruthy();
    await fireEvent.click(getAllByRole("button", { name: "New task" })[0]);
    expect(onCreateTask).toHaveBeenCalledTimes(1);
    expect(getByText("Capture")).toBeTruthy();
  });

  it("shows summary, scheduled work, progress and activity actions for an active project", async () => {
    const onTaskSelect = vi.fn();
    const onOpenView = vi.fn();
    const tasks = [
      task("late", "Late task", "ready", { priority: "urgent", dueDate: localDateAt(-1), color: "orange" }),
      task("moving", "Moving task", "in_progress", {
        dueDate: localDateAt(1),
        color: "blue",
        checklist: [
          { checked: true, text: "Plan" },
          { checked: false, text: "Build" },
        ],
        events: [{ actor: "agent:Reviewer", kind: "progress", text: "Build is underway", at: new Date().toISOString() }],
      }),
      task("blocked", "Blocked task", "inbox", { blocker: "Waiting on review", dueDate: localDateAt(2) }),
      task("next", "Next task", "ready", { priority: "high", dueDate: localDateAt(3) }),
      task("done", "Finished task", "done", {
        events: [{ actor: "human", kind: "done", text: "", at: new Date().toISOString() }],
      }),
    ];
    const { getByRole, getAllByRole, getByText } = render(HomePage, {
      props: { projectName: "Launch", projectDescription: "Release tasks", tasks, apiState: "available", onTaskSelect, onOpenView },
    });

    expect(getByText("Release tasks")).toBeTruthy();
    expect(getByRole("button", { name: /Overdue/ })).toBeTruthy();
    expect(getAllByRole("button", { name: /Blocked/ })[0]).toBeTruthy();
    expect(getByText("1 of 2 done")).toBeTruthy();
    expect(getByText("Next: Build")).toBeTruthy();
    await fireEvent.click(getAllByRole("button", { name: /Moving task/ })[0]);
    expect(onTaskSelect).toHaveBeenCalledWith("moving");
    await fireEvent.click(getAllByRole("button", { name: /Next task/ })[0]);
    expect(onTaskSelect).toHaveBeenCalledWith("next");
    await fireEvent.click(getByRole("button", { name: /Overdue/ }));
    expect(onOpenView).toHaveBeenCalledWith("list");
  });

  it("shows the empty in-progress state while retaining a ready task", () => {
    const { getByText } = render(HomePage, {
      props: { projectName: "Launch", tasks: [task("next", "Ready task", "ready")], apiState: "available" },
    });
    expect(getByText("Nothing is in progress yet. Move a task into In progress when you start it.")).toBeTruthy();
    expect(getByText("Ready task")).toBeTruthy();
  });
});
