// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import ColourRow from "./ColourRow.svelte";

afterEach(cleanup);

const options = [
  { key: "slate", label: "Slate", tone: "var(--tz-hue-slate)" },
  { key: "blue", label: "Blue", tone: "var(--tz-hue-blue)" },
];

describe("ColourRow", () => {
  it("marks the chosen colour and reports a pick by its key", async () => {
    const onPick = vi.fn();
    const { getByRole } = render(ColourRow, { props: { label: "Task colour", value: "slate", options, onPick } });
    expect(getByRole("radio", { name: "Slate" }).getAttribute("aria-checked")).toBe("true");
    expect(getByRole("radio", { name: "Blue" }).getAttribute("aria-checked")).toBe("false");
    await fireEvent.click(getByRole("radio", { name: "Blue" }));
    expect(onPick).toHaveBeenCalledWith("blue");
  });
});
