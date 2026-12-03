import { describe, expect, it, vi } from "vitest";
import type { CanvasHost } from "./canvas-host";
import { createTextEditing } from "./text-edit";
import type { WhiteboardItem } from "./whiteboard";

const item = (extra: Partial<WhiteboardItem>): WhiteboardItem =>
  ({
    id: "n1",
    kind: "sticky",
    x: 0,
    y: 0,
    w: 100,
    h: 80,
    z: 1,
    text: "old",
    color: null,
    fill: null,
    rotation: 0,
    shape: null,
    src: null,
    taskId: null,
    ...extra,
  }) as WhiteboardItem;

function fakeHost(items: WhiteboardItem[]) {
  return {
    selected: [] as string[],
    editingId: null as string | null,
    editEl: null as HTMLElement | null,
    displayItems: items,
  };
}

function setup(items: WhiteboardItem[]) {
  const host = fakeHost(items);
  const commit = vi.fn(async () => {});
  const onOpenTask = vi.fn();
  const editing = createTextEditing(host as unknown as CanvasHost, { onOpenTask, commit });
  return { host, commit, onOpenTask, ...editing };
}

describe("createTextEditing", () => {
  it("starts editing a note, but not an image or a task card", () => {
    const { host, startEditing } = setup([]);
    startEditing(item({ kind: "image" }));
    expect(host.editingId).toBeNull();
    startEditing(item({}));
    expect(host.editingId).toBe("n1");
    expect(host.selected).toEqual(["n1"]);
  });

  it("opens a task card's task, and starts editing anything else", () => {
    const task = item({ id: "card", kind: "task", taskId: "t1" });
    const note = item({ id: "n2" });
    const { onOpenTask, openItem, host } = setup([task, note]);
    openItem("card");
    expect(onOpenTask).toHaveBeenCalledWith("t1");
    openItem("n2");
    expect(host.editingId).toBe("n2");
    openItem("missing");
    expect(host.editingId).toBe("n2");
  });

  it("saves changed text as one update, and leaves unchanged text alone", () => {
    const { host, commit, finishEditing, startEditing } = setup([item({})]);
    startEditing(item({}));
    host.editEl = { innerHTML: "<p>new words</p>" } as HTMLElement;
    finishEditing();
    expect(commit).toHaveBeenCalledWith([expect.objectContaining({ type: "update", id: "n1" })], [expect.anything()]);
    expect(host.editingId).toBeNull();

    commit.mockClear();
    startEditing(item({}));
    host.editEl = { innerHTML: "old" } as HTMLElement;
    finishEditing();
    expect(commit).not.toHaveBeenCalled();
  });

  it("removes a note that was left empty, and drops it from the selection", () => {
    const { host, commit, finishEditing, startEditing } = setup([item({})]);
    startEditing(item({}));
    host.editEl = { innerHTML: "   " } as HTMLElement;
    finishEditing();
    expect(commit).toHaveBeenCalledWith([{ type: "delete", id: "n1" }], [expect.objectContaining({ type: "create" })]);
    expect(host.selected).toEqual([]);
  });
});
