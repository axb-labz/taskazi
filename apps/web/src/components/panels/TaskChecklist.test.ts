// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Task } from "../../lib/types";
import TaskChecklist from "./TaskChecklist.svelte";

afterEach(cleanup);

type ChecklistItem = Task["checklist"][number];

const items: ChecklistItem[] = [
  { id: "a", text: "Write spec", state: "todo", checked: false },
  { id: "b", text: "Review", state: "doing", checked: false },
  { id: "c", text: "Ship", state: "done", checked: true },
];

const sentChecklist = (onPatch: ReturnType<typeof vi.fn>, call = 0) =>
  (onPatch.mock.calls[call][0] as { checklist: { id: string; text: string }[] }).checklist;

describe("TaskChecklist when a person is not editing", () => {
  it("shows each item with its state, and nothing at all when there are none", () => {
    const { getByText, queryByText, rerender, container } = render(TaskChecklist, { props: { checklist: items, editing: false } });
    expect(getByText("Write spec")).toBeTruthy();
    expect(getByText("In progress")).toBeTruthy();
    expect(container.querySelector(".drawer-check-text.is-done")?.textContent).toBe("Ship");
    rerender({ checklist: [], editing: false });
    expect(queryByText("Checklist")).toBeNull();
  });
});

describe("TaskChecklist while editing", () => {
  it("moves an item down the list and sends the new order", async () => {
    const onPatch = vi.fn(async () => true);
    const { getAllByRole } = render(TaskChecklist, { props: { checklist: items, editing: true, onPatch } });
    await fireEvent.click(getAllByRole("button", { name: "↓" })[0]);
    expect(sentChecklist(onPatch).map((entry) => entry.id)).toEqual(["b", "a", "c"]);
  });

  it("moves an item up the list", async () => {
    const onPatch = vi.fn(async () => true);
    const { getAllByRole } = render(TaskChecklist, { props: { checklist: items, editing: true, onPatch } });
    await fireEvent.click(getAllByRole("button", { name: "↑" })[2]);
    expect(sentChecklist(onPatch).map((entry) => entry.id)).toEqual(["a", "c", "b"]);
  });

  it("cannot move the first item up or the last item down", () => {
    const { getAllByRole } = render(TaskChecklist, { props: { checklist: items, editing: true } });
    expect((getAllByRole("button", { name: "↑" })[0] as HTMLButtonElement).disabled).toBe(true);
    expect((getAllByRole("button", { name: "↓" })[2] as HTMLButtonElement).disabled).toBe(true);
  });

  it("removes an item and sends the rest", async () => {
    const onPatch = vi.fn(async () => true);
    const { getAllByRole } = render(TaskChecklist, { props: { checklist: items, editing: true, onPatch } });
    await fireEvent.click(getAllByRole("button", { name: "Remove" })[1]);
    expect(sentChecklist(onPatch).map((entry) => entry.id)).toEqual(["a", "c"]);
  });

  it("saves an edited item when Enter is pressed", async () => {
    const onPatch = vi.fn(async () => true);
    const { getAllByRole, getByLabelText } = render(TaskChecklist, { props: { checklist: items, editing: true, onPatch } });
    await fireEvent.click(getAllByRole("button", { name: "Edit" })[0]);
    const input = getByLabelText("Checklist item text") as HTMLInputElement;
    expect(input.value).toBe("Write spec");
    await fireEvent.input(input, { target: { value: "  Write the spec  " } });
    await fireEvent.keyDown(input, { key: "Enter" });
    expect(sentChecklist(onPatch)[0]).toMatchObject({ id: "a", text: "Write the spec", state: "todo" });
  });

  it("saves an edited item from its Save button", async () => {
    const onPatch = vi.fn(async () => true);
    const { getAllByRole, getByLabelText, getByRole } = render(TaskChecklist, { props: { checklist: items, editing: true, onPatch } });
    await fireEvent.click(getAllByRole("button", { name: "Edit" })[1]);
    await fireEvent.input(getByLabelText("Checklist item text"), { target: { value: "Review twice" } });
    await fireEvent.click(getByRole("button", { name: "Save" }));
    expect(sentChecklist(onPatch)[1]).toMatchObject({ id: "b", text: "Review twice", state: "doing" });
  });

  it("sends nothing when the edit is blank or unchanged", async () => {
    const onPatch = vi.fn(async () => true);
    const { getAllByRole, getByLabelText, getByRole } = render(TaskChecklist, { props: { checklist: items, editing: true, onPatch } });
    await fireEvent.click(getAllByRole("button", { name: "Edit" })[0]);
    await fireEvent.input(getByLabelText("Checklist item text"), { target: { value: "   " } });
    await fireEvent.click(getByRole("button", { name: "Save" }));
    await fireEvent.click(getAllByRole("button", { name: "Edit" })[0]);
    await fireEvent.click(getByRole("button", { name: "Save" }));
    expect(onPatch).not.toHaveBeenCalled();
  });

  it("cancels the edit on Escape without sending anything", async () => {
    const onPatch = vi.fn(async () => true);
    const { getAllByRole, getByLabelText, queryByLabelText } = render(TaskChecklist, {
      props: { checklist: items, editing: true, onPatch },
    });
    await fireEvent.click(getAllByRole("button", { name: "Edit" })[0]);
    await fireEvent.input(getByLabelText("Checklist item text"), { target: { value: "Changed" } });
    await fireEvent.keyDown(getByLabelText("Checklist item text"), { key: "Escape" });
    expect(queryByLabelText("Checklist item text")).toBeNull();
    expect(onPatch).not.toHaveBeenCalled();
  });
});

describe("TaskChecklist saves in order", () => {
  it("builds a second change on the first one while the first is still being saved", async () => {
    const onPatch = vi.fn(() => new Promise<boolean>(() => {}));
    const { getByRole } = render(TaskChecklist, { props: { checklist: items, onPatch } });
    await fireEvent.click(getByRole("button", { name: "Write spec: To do. Change to In progress" }));
    await fireEvent.click(getByRole("button", { name: "Review: In progress. Change to Done" }));
    expect(onPatch).toHaveBeenLastCalledWith({
      checklist: [
        { id: "a", text: "Write spec", state: "doing", checked: false },
        { id: "b", text: "Review", state: "done", checked: true },
        { id: "c", text: "Ship", state: "done", checked: true },
      ],
    });
  });
});
