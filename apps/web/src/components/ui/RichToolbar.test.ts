// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import RichToolbar from "./RichToolbar.svelte";

afterEach(cleanup);

describe("RichToolbar", () => {
  it("runs a formatting command on press, and keeps the text selection by stopping the default", async () => {
    const onCommand = vi.fn();
    const { getByRole } = render(RichToolbar, { props: { onCommand } });
    const notPrevented = await fireEvent.mouseDown(getByRole("button", { name: "Bold" }));
    expect(onCommand).toHaveBeenCalledWith("bold", undefined);
    expect(notPrevented).toBe(false);
  });

  it("runs a command from the keyboard, where the click has no pointer detail", async () => {
    const onCommand = vi.fn();
    const { getByRole } = render(RichToolbar, { props: { onCommand } });
    await fireEvent.click(getByRole("button", { name: "Italic" }), { detail: 0 });
    expect(onCommand).toHaveBeenCalledWith("italic", undefined);
  });

  it("does not run a second time for a pointer click, which the press already handled", async () => {
    const onCommand = vi.fn();
    const { getByRole } = render(RichToolbar, { props: { onCommand } });
    await fireEvent.click(getByRole("button", { name: "Underline" }), { detail: 1 });
    expect(onCommand).not.toHaveBeenCalled();
  });

  it("applies a highlight, or removes it", async () => {
    const onCommand = vi.fn();
    const { getByRole } = render(RichToolbar, { props: { onCommand } });
    await fireEvent.mouseDown(getByRole("button", { name: "Highlight #fff1a8" }));
    expect(onCommand).toHaveBeenLastCalledWith("hiliteColor", "#fff1a8");
    await fireEvent.mouseDown(getByRole("button", { name: "Remove highlight" }));
    expect(onCommand).toHaveBeenLastCalledWith("hiliteColor", "transparent");
  });

  it("applies a text colour from the preset row, and clears the formatting", async () => {
    const onCommand = vi.fn();
    const { getByRole } = render(RichToolbar, { props: { onCommand, inkColours: ["#202820"] } });
    await fireEvent.mouseDown(getByRole("button", { name: "Text colour #202820" }));
    expect(onCommand).toHaveBeenLastCalledWith("foreColor", "#202820");
    await fireEvent.mouseDown(getByRole("button", { name: "Clear formatting" }));
    expect(onCommand).toHaveBeenLastCalledWith("removeFormat", undefined);
  });

  it("applies a typed text colour when the custom colour is valid", async () => {
    const onCommand = vi.fn();
    const { getByLabelText } = render(RichToolbar, { props: { onCommand } });
    await fireEvent.change(getByLabelText("Custom text colour"), { target: { value: "#ABCDEF" } });
    expect(onCommand).toHaveBeenLastCalledWith("foreColor", "#abcdef");
  });

  it("offers no custom text colour where the text must keep to its presets", () => {
    const { queryByLabelText } = render(RichToolbar, { props: { customText: false } });
    expect(queryByLabelText("Custom text colour")).toBeNull();
  });
});
