// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CanvasHistory from "./CanvasHistory.svelte";

afterEach(cleanup);

describe("CanvasHistory", () => {
  it("lists who changed the whiteboard and what they did, newest first", () => {
    const entries = [
      { at: "2026-11-26T10:00:00.000Z", actor: "agent:Claude Code", kind: "created", text: 'Added a sticky note: "Plan"' },
      { at: "2026-11-26T09:00:00.000Z", actor: "human", kind: "changed", text: "Moved a text" },
    ];
    const { getByText, container } = render(CanvasHistory, { props: { entries, open: true } });
    expect(getByText('Added a sticky note: "Plan"')).toBeTruthy();
    const names = Array.from(container.querySelectorAll(".wb-history-who")).map((node) => node.textContent);
    expect(names).toEqual(["Claude Code", "You"]);
  });

  it("says so when nothing has changed yet", () => {
    const { getByText } = render(CanvasHistory, { props: { entries: [], open: true } });
    expect(getByText("Nothing has changed on the whiteboard yet.")).toBeTruthy();
  });

  it("is not shown while closed, and closes from its own button", async () => {
    const onClose = vi.fn();
    const { queryByRole, getByRole, rerender } = render(CanvasHistory, { props: { entries: [], open: false, onClose } });
    expect(queryByRole("region", { name: "Whiteboard history" })).toBeNull();
    await rerender({ entries: [], open: true, onClose });
    await fireEvent.click(getByRole("button", { name: "Close whiteboard history" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
