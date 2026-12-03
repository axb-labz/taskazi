// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CanvasToolbar from "./CanvasToolbar.svelte";

afterEach(cleanup);

describe("CanvasToolbar", () => {
  it("marks the current tool as pressed and reports a pick", async () => {
    const onPick = vi.fn();
    const { getByRole } = render(CanvasToolbar, { props: { tool: "rect", onPick } });
    expect(getByRole("button", { name: "Rectangle" }).getAttribute("aria-pressed")).toBe("true");
    expect(getByRole("button", { name: "Select" }).getAttribute("aria-pressed")).toBe("false");
    await fireEvent.click(getByRole("button", { name: "Task card" }));
    expect(onPick).toHaveBeenCalledWith("task");
  });
});
