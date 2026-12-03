// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import TaskDrawer from "./TaskDrawer.svelte";
import type { Task } from "../../lib/types";
import { COLOUR_CHOICES } from "../../lib/tasks/task-colour";

afterEach(cleanup);

const task = {
  id: "t_1",
  title: "Build the pricing page",
  brief: "",
  status: "ready",
  priority: "normal",
  events: [],
  color: "slate",
  checklist: [
    { id: "c1", text: "Draft copy", state: "todo", checked: false },
    { id: "c2", text: "Ship it", state: "doing", checked: false },
  ],
} as unknown as Task;

describe("TaskDrawer", () => {
  it("shows a saved blocker and lets the person clear it", async () => {
    const onClearBlocker = vi.fn();
    const blocked = { ...task, blocker: "Waiting on review" } as unknown as Task;
    const { getByText, getByRole } = render(TaskDrawer, { props: { task: blocked, onClearBlocker } });
    expect(getByText("Waiting on review")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: "Edit task" }));
    await fireEvent.click(getByRole("button", { name: "Clear blocker" }));
    expect(onClearBlocker).toHaveBeenCalledTimes(1);
  });

  it("edits the card's title, description, status, dates and colour", async () => {
    const onPatch = vi.fn().mockResolvedValue(true);
    const { getByRole, getByLabelText } = render(TaskDrawer, { props: { task, onPatch, colourChoices: COLOUR_CHOICES } });
    await fireEvent.click(getByRole("button", { name: "Edit task" }));
    await fireEvent.change(getByLabelText("Task title"), { target: { value: "Revised launch" } });
    await fireEvent.change(getByLabelText("Task description"), { target: { value: "Ship the approved copy" } });
    await fireEvent.change(getByLabelText("Task status"), { target: { value: "in_progress" } });
    await fireEvent.change(getByLabelText("Start date"), { target: { value: "2026-11-28" } });
    await fireEvent.change(getByLabelText("Due date"), { target: { value: "2026-12-02" } });
    await fireEvent.click(getByRole("radio", { name: "Blue" }));
    expect(onPatch).toHaveBeenCalledWith({ title: "Revised launch" });
    expect(onPatch).toHaveBeenCalledWith({ brief: "Ship the approved copy" });
    expect(onPatch).toHaveBeenCalledWith({ status: "in_progress" });
    expect(onPatch).toHaveBeenCalledWith({ startDate: "2026-11-28" });
    expect(onPatch).toHaveBeenCalledWith({ dueDate: "2026-12-02" });
    expect(onPatch).toHaveBeenCalledWith({ color: "blue" });
  });

  it("cycles a checklist item and sends the whole list", async () => {
    const onPatch = vi.fn().mockResolvedValue(true);
    const { getByRole } = render(TaskDrawer, { props: { task, onPatch } });
    await fireEvent.click(getByRole("button", { name: /Draft copy: To do/ }));
    expect(onPatch).toHaveBeenCalledWith({
      checklist: [
        { id: "c1", text: "Draft copy", state: "doing", checked: false },
        { id: "c2", text: "Ship it", state: "doing", checked: false },
      ],
    });
  });

  it("marks blocked with the trimmed reason and clears the field only when saved", async () => {
    const onMarkBlocked = vi.fn().mockResolvedValue(false);
    const { getByRole, getByLabelText } = render(TaskDrawer, { props: { task, onMarkBlocked } });
    await fireEvent.click(getByRole("button", { name: "Edit task" }));
    const reason = getByLabelText("Blocker reason") as HTMLInputElement;
    await fireEvent.input(reason, { target: { value: "  Waiting on legal  " } });
    await fireEvent.submit(reason.closest("form") as HTMLFormElement);
    expect(onMarkBlocked).toHaveBeenCalledWith("Waiting on legal");
    expect(reason.value).toBe("  Waiting on legal  ");
  });

  it("adds a checklist item from the edit form", async () => {
    const onPatch = vi.fn().mockResolvedValue(true);
    const { getByRole, getByLabelText } = render(TaskDrawer, { props: { task, onPatch } });
    await fireEvent.click(getByRole("button", { name: "Edit task" }));
    const input = getByLabelText("New checklist item") as HTMLInputElement;
    await fireEvent.input(input, { target: { value: "  Review  " } });
    await fireEvent.submit(input.closest("form") as HTMLFormElement);
    const sent = onPatch.mock.calls[0][0] as { checklist: { text: string; state: string }[] };
    expect(sent.checklist.at(-1)).toMatchObject({ text: "Review", state: "todo" });
  });

  it("asks to delete only from the edit form", async () => {
    const onDelete = vi.fn();
    const { getByRole, queryByRole } = render(TaskDrawer, { props: { task, onDelete } });
    expect(queryByRole("button", { name: "Delete task" })).toBeNull();
    await fireEvent.click(getByRole("button", { name: "Edit task" }));
    await fireEvent.click(getByRole("button", { name: "Delete task" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});

describe("TaskDrawer shows only what a card has", () => {
  it("leaves out an empty description, dates, labels and checklist when a person is reading", () => {
    const bare = { ...task, checklist: [] } as unknown as Task;
    const { queryByText, queryByRole } = render(TaskDrawer, { props: { task: bare } });
    expect(queryByText("No description yet.")).toBeNull();
    expect(queryByText("Start")).toBeNull();
    expect(queryByText("Due")).toBeNull();
    expect(queryByText("Labels")).toBeNull();
    expect(queryByText("Checklist")).toBeNull();
    expect(queryByRole("heading", { name: "Comments" })).toBeTruthy();
  });

  it("shows the dates and labels a card does have", () => {
    const dated = { ...task, startDate: "2026-11-20", dueDate: "2026-12-01", labels: ["web"] } as unknown as Task;
    const { getByText } = render(TaskDrawer, { props: { task: dated } });
    expect(getByText("Start")).toBeTruthy();
    expect(getByText("Due")).toBeTruthy();
    expect(getByText("web")).toBeTruthy();
  });
});

describe("TaskDrawer stored notes", () => {
  it("shows well-formed notes and skips a malformed one or an unsafe link instead of failing", () => {
    const withNotes = {
      ...task,
      description: [
        { type: "paragraph", children: [{ text: "Kept note" }] },
        { type: "paragraph" },
        { type: "link", url: "javascript:alert(1)", children: [{ text: "Unsafe" }] },
        { type: "link", url: "https://example.com/spec", children: [{ text: "Spec" }] },
        { type: "image", url: "https://example.com/diagram.png", alt: "Release diagram" },
        { type: "unknown", value: "ignored" },
      ],
    } as unknown as Task;
    const { getByText, queryByText, getByRole } = render(TaskDrawer, { props: { task: withNotes } });
    expect(getByText("Kept note")).toBeTruthy();
    expect(getByRole("link", { name: "Spec" }).getAttribute("href")).toBe("https://example.com/spec");
    expect(getByRole("img", { name: "Release diagram" }).getAttribute("src")).toBe("https://example.com/diagram.png");
    expect(getByText("Release diagram")).toBeTruthy();
    expect(queryByText("Unsafe")).toBeNull();
  });
});

describe("TaskDrawer checklist Escape", () => {
  it("cancels the inline checklist edit without bubbling to close the drawer", async () => {
    const onClose = vi.fn();
    const window_ = vi.fn();
    window.addEventListener("keydown", window_);
    const { getByRole, getAllByRole, getByLabelText } = render(TaskDrawer, { props: { task, onClose } });
    await fireEvent.click(getByRole("button", { name: "Edit task" }));
    await fireEvent.click(getAllByRole("button", { name: "Edit" })[0]);
    await fireEvent.keyDown(getByLabelText("Checklist item text"), { key: "Escape" });
    expect(window_).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    window.removeEventListener("keydown", window_);
  });
});

describe("TaskDrawer history", () => {
  it("shows who did what on the card, newest first, with an agent's progress note", () => {
    const task: Task = {
      id: "t1",
      projectId: "p1",
      title: "Login page",
      brief: "",
      status: "in_progress",
      priority: "normal",
      color: "slate",
      labels: [],
      checklist: [],
      position: 0,
      events: [
        { actor: "human", kind: "created", text: "Task created", at: "2026-11-24T08:00:00.000Z" },
        { actor: "agent:Claude Code", kind: "progress", text: "Login form drafted", at: "2026-11-25T09:00:00.000Z" },
      ],
    };
    const { getByRole, getByText, container } = render(TaskDrawer, { props: { task } });
    expect(getByRole("heading", { name: "History" })).toBeTruthy();
    expect(getByText("Login form drafted")).toBeTruthy();
    const names = Array.from(container.querySelectorAll(".drawer-history-who")).map((node) => node.textContent);
    expect(names).toEqual(["Claude Code", "You"]);
  });
});
