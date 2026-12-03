// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import BoardLane from "./BoardLane.svelte";
import type { BoardCard } from "../../lib/tasks/board-card";
import type { BoardColumn } from "../../lib/tasks/task-list";

afterEach(cleanup);

const task = (overrides: Partial<BoardCard> = {}) =>
  ({
    id: "t1",
    projectId: "p1",
    title: "Prepare release",
    status: "ready",
    priority: "high",
    color: "blue",
    dueDate: "2026-11-27",
    blocker: undefined,
    checklist: [{ checked: true }, { checked: false }],
    ...overrides,
  }) as BoardCard;

const column = { status: "ready" as BoardColumn, label: "Ready" };

describe("BoardLane", () => {
  it("renders task state and delegates opening and keyboard behavior", async () => {
    const onOpenTask = vi.fn();
    const onCardKey = vi.fn();
    const item = task({ blocker: "Waiting for review" });
    const { getByRole, getByText } = render(BoardLane, {
      props: { column, items: [item], today: "2026-11-28", onOpenTask, onCardKey, labelOf: () => "Ready" },
    });
    const title = getByRole("button", { name: "Prepare release" });
    expect(getByText("Waiting for review")).toBeTruthy();
    expect(getByText("High")).toBeTruthy();
    expect(getByText("1/2")).toBeTruthy();
    expect(getByText("Yesterday")).toBeTruthy();
    await fireEvent.click(title);
    await fireEvent.keyDown(title, { key: "Enter" });
    expect(onOpenTask).toHaveBeenCalledWith("t1");
    expect(onCardKey).toHaveBeenCalledWith(expect.any(Object), item, "ready");
  });

  it("forwards column and card drag events with their positions", async () => {
    const onColumnOver = vi.fn();
    const onColumnLeave = vi.fn();
    const onColumnDrop = vi.fn();
    const onCardOver = vi.fn();
    const onCardDrop = vi.fn();
    const onStartDrag = vi.fn();
    const onEndDrag = vi.fn();
    const item = task();
    const { getByRole } = render(BoardLane, {
      props: { column, items: [item], onColumnOver, onColumnLeave, onColumnDrop, onCardOver, onCardDrop, onStartDrag, onEndDrag },
    });
    const group = getByRole("group", { name: "Ready, 1 tasks" });
    const card = getByRole("article", { name: /Prepare release/ });
    const transfer = { setData: vi.fn(), getData: vi.fn(() => "t1"), effectAllowed: "move" };
    await fireEvent.dragOver(group, { dataTransfer: transfer });
    await fireEvent.dragLeave(group, { dataTransfer: transfer });
    await fireEvent.drop(group, { dataTransfer: transfer });
    await fireEvent.dragStart(card, { dataTransfer: transfer });
    await fireEvent.dragOver(card, { dataTransfer: transfer });
    await fireEvent.drop(card, { dataTransfer: transfer });
    await fireEvent.dragEnd(card, { dataTransfer: transfer });
    expect(onColumnOver).toHaveBeenCalledWith(expect.any(Object), "ready", 1);
    expect(onColumnLeave).toHaveBeenCalledWith(expect.any(Object), "ready");
    expect(onColumnDrop).toHaveBeenCalledWith(expect.any(Object), "ready");
    expect(onStartDrag).toHaveBeenCalledWith(expect.any(Object), item);
    expect(onCardOver).toHaveBeenCalledWith(expect.any(Object), "ready", 0);
    expect(onCardDrop).toHaveBeenCalledWith(expect.any(Object), "ready");
    expect(onEndDrag).toHaveBeenCalledTimes(1);
  });

  it("composes a task and cancels on Escape", async () => {
    const onStartCompose = vi.fn();
    const onSubmitDraft = vi.fn();
    const onCancelCompose = vi.fn();
    const props = { column, items: [], canAdd: true, composing: false, onStartCompose, onSubmitDraft, onCancelCompose };
    const { getByRole, rerender } = render(BoardLane, { props });
    await fireEvent.click(getByRole("button", { name: "+ Add a task" }));
    expect(onStartCompose).toHaveBeenCalledWith("ready");
    await rerender({ ...props, composing: true });
    const input = getByRole("textbox", { name: "New task in Ready" });
    await fireEvent.keyDown(input, { key: "Escape" });
    expect(onCancelCompose).toHaveBeenCalledTimes(1);
    await rerender({ ...props, composing: true });
    await fireEvent.click(getByRole("button", { name: "Cancel" }));
    expect(onCancelCompose).toHaveBeenCalledTimes(2);
  });

  it("submits a composed task and explains empty columns differently", async () => {
    const onSubmitDraft = vi.fn();
    const blocked = { status: "blocked" as BoardColumn, label: "Blocked" };
    const { getByRole, getByText, rerender } = render(BoardLane, {
      props: { column, items: [], canAdd: true, composing: true, draftTitle: "New work", onSubmitDraft },
    });
    await fireEvent.submit(getByRole("textbox", { name: "New task in Ready" }).closest("form")!);
    expect(onSubmitDraft).toHaveBeenCalledWith("ready");
    await rerender({ column: blocked, items: [], canAdd: false, composing: false });
    expect(getByText("Nothing blocked")).toBeTruthy();
    expect(getByRole("group", { name: "Blocked, 0 tasks" })).toBeTruthy();
  });
});
