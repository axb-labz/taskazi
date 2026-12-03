// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import BoardPage from "./BoardPage.svelte";

afterEach(cleanup);

const tasks = [
  { id: "a", title: "First ready", status: "ready", priority: "normal", color: "blue", checklist: [] },
  { id: "b", title: "Second ready", status: "ready", priority: "normal", color: "teal", checklist: [] },
  { id: "d", title: "Inbox copy", status: "inbox", priority: "normal", color: "slate", checklist: [] },
];

describe("BoardPage header", () => {
  it("names the project above the board's heading", () => {
    const { getByRole, getByText } = render(BoardPage, { props: { projectName: "Launch", tasks } });
    expect(getByText("Launch")).toBeTruthy();
    expect(getByRole("heading", { name: "Project board" })).toBeTruthy();
  });

  it("says how many tasks sit in each column, under the heading", () => {
    const { getByText } = render(BoardPage, { props: { projectName: "Launch", tasks } });
    expect(getByText("We have 1 to do and 2 ready.")).toBeTruthy();
  });
});

describe("BoardPage", () => {
  it("moves a card within its column with Shift+Down", async () => {
    const onDrop = vi.fn();
    const { getAllByRole } = render(BoardPage, { props: { projectName: "Launch", tasks, onDrop } });
    const titles = getAllByRole("button", { name: /ready$/ });
    await fireEvent.keyDown(titles[0], { key: "ArrowDown", shiftKey: true });
    expect(onDrop).toHaveBeenCalledWith("a", "ready", ["b", "a"]);
  });

  it("opens a task with Enter from its title", async () => {
    const onOpenTask = vi.fn();
    const { getAllByRole } = render(BoardPage, { props: { projectName: "Launch", tasks, onOpenTask } });
    await fireEvent.keyDown(getAllByRole("button", { name: /ready$/ })[1], { key: "Enter" });
    expect(onOpenTask).toHaveBeenCalledWith("b");
  });
});

describe("BoardPage dragging", () => {
  const transfer = () => ({ setData: vi.fn(), getData: vi.fn(() => "a"), effectAllowed: "", dropEffect: "", types: ["text/plain"] });

  it("drops a dragged card onto another card, and reports the column's new order", async () => {
    const onDrop = vi.fn();
    const { getByText } = render(BoardPage, { props: { projectName: "Launch", tasks, onDrop } });
    const dataTransfer = transfer();
    const first = getByText("First ready").closest('[draggable="true"]') as HTMLElement;
    const second = getByText("Second ready").closest('[draggable="true"]') as HTMLElement;
    await fireEvent.dragStart(first, { dataTransfer });
    await fireEvent.dragOver(second, { dataTransfer, clientY: 10 });
    await fireEvent.drop(second, { dataTransfer, clientY: 10 });
    expect(onDrop).toHaveBeenCalledWith("a", "ready", expect.arrayContaining(["a", "b"]));
    expect(onDrop.mock.calls[0][2]).toHaveLength(2);
  });

  it("does nothing when a drag ends without a drop", async () => {
    const onDrop = vi.fn();
    const { getByText } = render(BoardPage, { props: { projectName: "Launch", tasks, onDrop } });
    const dataTransfer = transfer();
    const first = getByText("First ready").closest('[draggable="true"]') as HTMLElement;
    await fireEvent.dragStart(first, { dataTransfer });
    await fireEvent.dragEnd(first, { dataTransfer });
    expect(onDrop).not.toHaveBeenCalled();
  });
});

describe("BoardPage reorder under a colour filter", () => {
  it("keeps the cards the filter hides in place when a card moves past its visible neighbour", async () => {
    const onDrop = vi.fn();
    const filtered = [
      { id: "a", title: "First ready", status: "ready", priority: "normal", color: "blue", checklist: [] },
      { id: "b", title: "Second ready", status: "ready", priority: "normal", color: "teal", checklist: [] },
      { id: "c", title: "Third ready", status: "ready", priority: "normal", color: "blue", checklist: [] },
    ];
    const { getAllByRole, getByRole } = render(BoardPage, { props: { projectName: "Launch", tasks: filtered, onDrop } });
    await fireEvent.click(getByRole("radio", { name: "Blue" }));
    const titles = getAllByRole("button", { name: /ready$/ });
    await fireEvent.keyDown(titles[0], { key: "ArrowDown", shiftKey: true });

    expect(onDrop).toHaveBeenCalledWith("a", "ready", ["b", "c", "a"]);
  });
});

describe("BoardPage column actions", () => {
  it("moves a card to the next work column with Shift+Right", async () => {
    const onDrop = vi.fn();
    const active = { id: "p", title: "In progress item", status: "in_progress", priority: "normal", color: "blue", checklist: [] };
    const { getByRole } = render(BoardPage, { props: { projectName: "Launch", tasks: [active], onDrop } });
    await fireEvent.keyDown(getByRole("button", { name: /In progress item/ }), { key: "ArrowRight", shiftKey: true });
    expect(onDrop).toHaveBeenCalledWith("p", "review", ["p"]);
  });

  it("opens the blocker dialog instead of moving a card into Blocked by dragging", async () => {
    const onBlock = vi.fn();
    const onDrop = vi.fn();
    const transfer = { setData: vi.fn(), getData: vi.fn(() => "a"), effectAllowed: "move", dropEffect: "" };
    const { getByText, getByRole } = render(BoardPage, { props: { projectName: "Launch", tasks, onDrop, onBlock } });
    const card = getByText("First ready").closest('[draggable="true"]') as HTMLElement;
    const blocked = getByRole("group", { name: /Blocked/ });
    await fireEvent.dragStart(card, { dataTransfer: transfer });
    await fireEvent.dragOver(blocked, { dataTransfer: transfer });
    await fireEvent.drop(blocked, { dataTransfer: transfer });
    expect(onBlock).toHaveBeenCalledWith("a");
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("starts inline composition and does not create a blank task", async () => {
    const onCreate = vi.fn();
    const { getByRole, queryByRole } = render(BoardPage, { props: { projectName: "Launch", tasks, onCreate } });
    const todo = within(getByRole("group", { name: /To do/ }));
    await fireEvent.click(todo.getByRole("button", { name: "+ Add a task" }));
    const title = getByRole("textbox", { name: "New task in To do" });
    await fireEvent.submit(title.closest("form")!);
    expect(onCreate).not.toHaveBeenCalled();
    await fireEvent.input(title, { target: { value: "A new task" } });
    await fireEvent.submit(title.closest("form")!);
    expect(onCreate).toHaveBeenCalledWith("A new task", "inbox");
    await fireEvent.keyDown(title, { key: "Escape" });
    expect(queryByRole("textbox", { name: "New task in To do" })).toBeNull();
  });

  it("opens a card by click or Space and moves it between columns with arrow shortcuts", async () => {
    const onOpenTask = vi.fn();
    const onDrop = vi.fn();
    const active = { id: "p", title: "Active item", status: "in_progress", priority: "normal", color: "teal", checklist: [] };
    const { getByRole } = render(BoardPage, { props: { projectName: "Launch", tasks: [...tasks, active], onOpenTask, onDrop } });
    const ready = getByRole("button", { name: /First ready/ });
    await fireEvent.click(ready);
    await fireEvent.keyDown(ready, { key: " " });
    expect(onOpenTask).toHaveBeenCalledWith("a");
    await fireEvent.keyDown(ready, { key: "ArrowLeft", shiftKey: true });
    expect(onDrop).toHaveBeenCalledWith("a", "inbox", ["d", "a"]);
    await fireEvent.keyDown(getByRole("button", { name: /Active item/ }), { key: "ArrowRight", shiftKey: true });
    expect(onDrop).toHaveBeenCalledWith("p", "review", ["p"]);
  });

  it("keeps a drop marker while moving within a column and clears it when leaving", async () => {
    const { container, getByRole, getByText } = render(BoardPage, { props: { projectName: "Launch", tasks } });
    const first = getByText("First ready").closest('[draggable="true"]') as HTMLElement;
    const group = getByRole("group", { name: "Ready, 2 tasks" });
    const transfer = { setData: vi.fn(), getData: vi.fn(() => "a"), effectAllowed: "move", dropEffect: "" };
    await fireEvent.dragStart(first, { dataTransfer: transfer });
    await fireEvent.dragOver(group, { dataTransfer: transfer });
    const internalLeave = new Event("dragleave", { bubbles: true });
    Object.defineProperty(internalLeave, "relatedTarget", { value: first });
    group.dispatchEvent(internalLeave);
    expect(group.classList.contains("is-over")).toBe(true);
    await fireEvent.dragLeave(group, { relatedTarget: document.body, dataTransfer: transfer });
    expect(group.classList.contains("is-over")).toBe(false);
    await fireEvent.dragEnd(first, { dataTransfer: transfer });
    expect(container.querySelector(".drop-line")).toBeNull();
  });
});
