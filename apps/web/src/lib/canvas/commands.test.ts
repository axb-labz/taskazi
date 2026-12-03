import { describe, expect, it, vi } from "vitest";
import type { CanvasHost } from "./canvas-host";
import { createCommands } from "./commands";
import { EMPTY_HISTORY, nextRedo, nextUndo } from "./history";
import type { CanvasOp, WhiteboardItem } from "./whiteboard";

const note = (id: string, x = 0, y = 0): WhiteboardItem => ({
  id,
  kind: "sticky",
  x,
  y,
  w: 100,
  h: 80,
  z: 1,
  text: id,
  color: "#fff1a8",
  fill: null,
  rotation: 0,
  shape: null,
  src: null,
  taskId: null,
});

function fakeHost(items: WhiteboardItem[]) {
  const host = {
    selected: [] as string[],
    selectedItems: [] as WhiteboardItem[],
    displayItems: items,
    editingId: null as string | null,
    overrides: {} as Record<string, unknown>,
    optimistic: [] as WhiteboardItem[],
    undoHistory: EMPTY_HISTORY,
    notice: "",
    setNotice(text: string) {
      host.notice = text;
    },
    markFresh: vi.fn(),
    settleNudge: vi.fn(async () => {}),
  };
  return host;
}

const asHost = (host: ReturnType<typeof fakeHost>) => host as unknown as CanvasHost;

describe("createCommands", () => {
  it("creates an item, selects it, and makes the step undoable once the save is accepted", async () => {
    const host = fakeHost([]);
    const save = vi.fn<(ops: CanvasOp[]) => Promise<boolean>>(async () => true);
    const commands = createCommands(asHost(host), save);
    await commands.create(note("n1"));
    expect(host.markFresh).toHaveBeenCalledWith("n1");
    expect(host.selected).toEqual(["n1"]);
    expect(save.mock.calls[0][0]).toEqual([expect.objectContaining({ type: "create" })]);
    expect(nextUndo(host.undoHistory)).toBeDefined();

    await commands.undo();
    expect(host.settleNudge).toHaveBeenCalled();
    expect(save.mock.calls[1][0]).toEqual([expect.objectContaining({ type: "delete", id: "n1" })]);
    expect(nextRedo(host.undoHistory)).toBeDefined();
    await commands.redo();
    expect(save.mock.calls[2][0]).toEqual([expect.objectContaining({ type: "create", item: expect.objectContaining({ id: "n1" }) })]);
    expect(nextUndo(host.undoHistory)).toBeDefined();
  });

  it("keeps a refused change out of the undo history", async () => {
    const host = fakeHost([]);
    const commands = createCommands(
      asHost(host),
      vi.fn(async () => false),
    );
    await commands.create(note("n1"));
    expect(nextUndo(host.undoHistory)).toBeUndefined();
  });

  it("treats a save that throws as refused, and drops the optimistic item", async () => {
    const host = fakeHost([]);
    const commands = createCommands(
      asHost(host),
      vi.fn(async () => {
        throw new Error("network");
      }),
    );
    await commands.create(note("n1"));
    expect(host.optimistic).toEqual([]);
    expect(nextUndo(host.undoHistory)).toBeUndefined();
  });

  it("deletes the selection in one change and clears the selection", async () => {
    const items = [note("a"), note("b")];
    const host = fakeHost(items);
    host.selected = ["a"];
    const save = vi.fn<(ops: CanvasOp[]) => Promise<boolean>>(async () => true);
    await createCommands(asHost(host), save).deleteSelected();
    expect(host.selected).toEqual([]);
    expect(save.mock.calls[0][0]).toEqual([expect.objectContaining({ type: "delete", id: "a" })]);
  });

  it("does nothing to recolour an empty selection", async () => {
    const host = fakeHost([]);
    const save = vi.fn<(ops: CanvasOp[]) => Promise<boolean>>(async () => true);
    await createCommands(asHost(host), save).recolour([], "color", "#000000");
    expect(save).not.toHaveBeenCalled();
  });

  it("does nothing when undo or redo has no history, and skips an empty commit", async () => {
    const host = fakeHost([]);
    const save = vi.fn<(ops: CanvasOp[]) => Promise<boolean>>(async () => true);
    const commands = createCommands(asHost(host), save);
    await commands.commit([], []);
    await commands.undo();
    await commands.redo();
    expect(host.settleNudge).toHaveBeenCalledTimes(2);
    expect(save).not.toHaveBeenCalled();
  });

  it("duplicates selected items and brings them to the front", async () => {
    const original = note("n1", 10, 20);
    const host = fakeHost([original]);
    host.selected = [original.id];
    host.selectedItems = [original];
    const save = vi.fn<(ops: CanvasOp[]) => Promise<boolean>>(async () => true);
    const commands = createCommands(asHost(host), save);
    await commands.duplicateSelected();
    expect(save.mock.calls[0][0]).toEqual([
      expect.objectContaining({ type: "create", item: { ...original, id: expect.any(String), x: 34, y: 44, z: 2 } }),
    ]);
    expect(host.selected).toEqual([expect.any(String)]);
    host.selectedItems = [original];
    await commands.bringToFront();
    expect(save.mock.calls[1][0]).toEqual([expect.objectContaining({ type: "update", id: "n1", patch: { z: 2 } })]);
  });

  it("describes an image only when the alternate text changes and recolours real targets", async () => {
    const image = { ...note("image"), kind: "image" as const, alt: null };
    const host = fakeHost([image]);
    const save = vi.fn<(ops: CanvasOp[]) => Promise<boolean>>(async () => true);
    const commands = createCommands(asHost(host), save);
    await commands.describeImage(image, "");
    expect(save).not.toHaveBeenCalled();
    await commands.describeImage(image, "  Release diagram  ");
    expect(save).toHaveBeenCalledWith([expect.objectContaining({ type: "update", id: "image", patch: { alt: "Release diagram" } })]);
    await commands.recolour([image], "color", "#000000");
    expect(save).toHaveBeenLastCalledWith([expect.objectContaining({ type: "update", id: "image", patch: { color: "#000000" } })]);
  });
});
