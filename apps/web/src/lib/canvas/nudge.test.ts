import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CanvasHost } from "./canvas-host";
import { createNudger } from "./nudge";
import type { WhiteboardItem } from "./whiteboard";

function item(id: string, x: number, y: number): WhiteboardItem {
  return { id, kind: "sticky", x, y, w: 100, h: 80, z: 1, text: "", rotation: 0 } as unknown as WhiteboardItem;
}

function fakeHost(items: WhiteboardItem[]) {
  const host = {
    selectedItems: items,
    overrides: {} as Record<string, unknown>,
    announce: vi.fn(),
    commit: vi.fn(async () => {}),
  };
  return { host, asHost: host as unknown as CanvasHost };
}

describe("arrow-key nudges", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("saves a run of presses as one change, with one undo step back to where it began", async () => {
    const { host, asHost } = fakeHost([item("a", 10, 20)]);
    const nudger = createNudger(asHost);
    nudger.adjust(1, 0, "move");
    nudger.adjust(1, 0, "move");
    nudger.adjust(0, 1, "move");
    expect(host.commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(500);
    await vi.waitFor(() => expect(host.commit).toHaveBeenCalledTimes(1));
    const [forward, back] = host.commit.mock.calls[0] as unknown as [
      { patch: { x: number; y: number } }[],
      { patch: { x: number; y: number } }[],
    ];
    expect(forward).toEqual([{ type: "update", id: "a", patch: { x: 12, y: 21 } }]);
    expect(back).toEqual([{ type: "update", id: "a", patch: { x: 10, y: 20 } }]);
    expect(host.announce).toHaveBeenCalledWith("Moved to 12, 21");
  });

  it("saves the pending run before a different kind of nudge starts", async () => {
    const { host, asHost } = fakeHost([item("a", 0, 0)]);
    const nudger = createNudger(asHost);
    nudger.adjust(1, 0, "move");
    nudger.adjust(1, 0, "resize");
    await vi.waitFor(() => expect(host.commit).toHaveBeenCalledTimes(1));
    expect(host.announce).toHaveBeenLastCalledWith("Moved to 1, 0");
  });

  it("does nothing when nothing is selected", () => {
    const { host, asHost } = fakeHost([]);
    createNudger(asHost).adjust(1, 0, "move");
    vi.advanceTimersByTime(1000);
    expect(host.commit).not.toHaveBeenCalled();
  });
});
