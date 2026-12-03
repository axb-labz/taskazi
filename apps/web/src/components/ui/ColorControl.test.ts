// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import ColorControl from "./ColorControl.svelte";

afterEach(cleanup);

const palette = ["#ff0000", "#00ff00"];

describe("ColorControl", () => {
  it("picks a palette colour, and marks the one that is in use", async () => {
    const onPick = vi.fn();
    const { getByRole } = render(ColorControl, { props: { label: "Fill", value: "#00FF00", palette, onPick } });
    expect(getByRole("button", { name: "Fill #00ff00" }).getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(getByRole("button", { name: "Fill #ff0000" }));
    expect(onPick).toHaveBeenCalledWith("#ff0000");
  });

  it("offers a 'none' choice when allowed, and picks null from it", async () => {
    const onPick = vi.fn();
    const { getByRole } = render(ColorControl, { props: { label: "Fill", value: null, palette, allowNone: true, onPick } });
    expect(getByRole("button", { name: "Fill: none" }).getAttribute("aria-pressed")).toBe("true");
    await fireEvent.click(getByRole("button", { name: "Fill #ff0000" }));
    await fireEvent.click(getByRole("button", { name: "Fill: none" }));
    expect(onPick).toHaveBeenLastCalledWith(null);
  });

  it("has no 'none' choice unless it is allowed", () => {
    const { queryByRole } = render(ColorControl, { props: { label: "Fill", value: null, palette } });
    expect(queryByRole("button", { name: "Fill: none" })).toBeNull();
  });

  it("takes a typed hex code once it is valid", async () => {
    const onPick = vi.fn();
    const { getByLabelText } = render(ColorControl, { props: { label: "Fill", value: "#246b58", palette, onPick } });
    const hex = getByLabelText("Fill hex code") as HTMLInputElement;
    expect(hex.value).toBe("#246b58");
    await fireEvent.change(hex, { target: { value: "#ABC" } });
    expect(onPick).toHaveBeenCalledWith("#aabbcc");
  });

  it("puts the last colour back when the typed hex code is not a colour", async () => {
    const onPick = vi.fn();
    const { getByLabelText } = render(ColorControl, { props: { label: "Fill", value: "#246b58", palette, onPick } });
    const hex = getByLabelText("Fill hex code") as HTMLInputElement;
    await fireEvent.change(hex, { target: { value: "not a colour" } });
    expect(onPick).not.toHaveBeenCalled();
    expect(hex.value).toBe("#246b58");
  });

  it("takes a colour from the picker", async () => {
    const onPick = vi.fn();
    const { getByLabelText } = render(ColorControl, { props: { label: "Fill", value: null, palette, onPick } });
    await fireEvent.change(getByLabelText("Custom fill"), { target: { value: "#123456" } });
    expect(onPick).toHaveBeenCalledWith("#123456");
  });

  it("shows only the presets when custom colours are off", () => {
    const { queryByLabelText, getByRole } = render(ColorControl, { props: { label: "Fill", value: null, palette, custom: false } });
    expect(queryByLabelText("Fill hex code")).toBeNull();
    expect(queryByLabelText("Custom fill")).toBeNull();
    expect(getByRole("button", { name: "Fill #00ff00" })).toBeTruthy();
  });

  it("leaves the hex field when Enter is pressed, so the change is taken", async () => {
    const { getByLabelText } = render(ColorControl, { props: { label: "Fill", value: "#246b58", palette } });
    const hex = getByLabelText("Fill hex code") as HTMLInputElement;
    const blur = vi.spyOn(hex, "blur");
    await fireEvent.keyDown(hex, { key: "Enter" });
    expect(blur).toHaveBeenCalled();
  });
});
