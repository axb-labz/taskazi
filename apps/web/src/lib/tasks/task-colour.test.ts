import { describe, expect, it } from "vitest";
import { COLOUR_KEYS, COLOUR_OPTIONS, colourLabel, colourVar, filterByColour, statusColourVar } from "./task-colour";

describe("task colour palette", () => {
  it("offers nine colours, all different names", () => {
    expect(COLOUR_KEYS).toHaveLength(9);
    expect(new Set(COLOUR_KEYS).size).toBe(9);
    expect(COLOUR_OPTIONS.map((option) => option.key)).toEqual([...COLOUR_KEYS]);
  });

  it("names each colour and maps anything outside the palette to the default", () => {
    expect(colourVar("green")).toBe("var(--tz-hue-green)");
    expect(colourVar("violet")).toBe("var(--tz-hue-violet)");
    expect(colourVar("mauve")).toBe("var(--tz-hue-slate)");
    expect(colourLabel("yellow")).toBe("Yellow");
  });

  it("gives each status its own colour, so columns read apart", () => {
    const hues = ["inbox", "ready", "in_progress", "blocked", "review", "done"].map(statusColourVar);
    expect(new Set(hues).size).toBe(hues.length);
    expect(statusColourVar("blocked")).toBe("var(--tz-hue-red)");
  });

  it("filters by a task's colour", () => {
    const tasks = [
      { id: "a", color: "blue" },
      { id: "b", color: "slate" },
      { id: "c", color: "blue" },
    ];
    expect(filterByColour(tasks, "all")).toHaveLength(3);
    expect(filterByColour(tasks, "blue").map((task) => task.id)).toEqual(["a", "c"]);
  });
});
