import { describe, expect, it } from "vitest";
import { PRIORITY_LEVELS, priorityLabel } from "./priority";

describe("priority labels", () => {
  it("writes each level with a capital first letter, and keeps the stored value lowercase", () => {
    expect(PRIORITY_LEVELS.map(priorityLabel)).toEqual(["Low", "Normal", "High", "Urgent"]);
    expect(PRIORITY_LEVELS).toEqual(["low", "normal", "high", "urgent"]);
  });

  it("leaves an empty value empty", () => {
    expect(priorityLabel("")).toBe("");
  });
});
