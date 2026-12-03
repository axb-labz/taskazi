// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CanvasSelectionBar from "./CanvasSelectionBar.svelte";
import type { WhiteboardItem } from "../../lib/canvas/whiteboard";

afterEach(cleanup);

const note = { id: "n1", kind: "sticky", color: "#fff", x: 0, y: 0, w: 100, h: 100, z: 1, text: "" } as unknown as WhiteboardItem;

describe("CanvasSelectionBar", () => {
  it("shows the colour control and the arrange actions for a note", async () => {
    const onDelete = vi.fn();
    const { getByRole, queryByRole } = render(CanvasSelectionBar, { props: { stickies: [note], onDelete } });
    expect(getByRole("toolbar", { name: "Selection" })).toBeTruthy();
    expect(queryByRole("toolbar", { name: "Text formatting" })).toBeNull();
    await fireEvent.click(getByRole("button", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("shows the formatting row when one item takes formatting", () => {
    const { getByRole } = render(CanvasSelectionBar, { props: { formatTarget: note, stickies: [note] } });
    expect(getByRole("toolbar", { name: "Text formatting" })).toBeTruthy();
  });
});

describe("CanvasSelectionBar image description", () => {
  it("asks for a description when one image is selected and reports the edit on change", async () => {
    const onAlt = vi.fn();
    const image = { id: "i1", kind: "image", shape: null, text: "", alt: null } as unknown as WhiteboardItem;
    const { getByLabelText } = render(CanvasSelectionBar, { props: { imageTarget: image, onAlt } });
    const field = getByLabelText("Description") as HTMLInputElement;
    await fireEvent.change(field, { target: { value: "Pricing chart" } });
    expect(onAlt).toHaveBeenCalledWith("Pricing chart");
  });
});
