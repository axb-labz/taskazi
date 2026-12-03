import { describe, expect, it } from "vitest";
import { projectChanges } from "./project-edit";

const item = { id: "p1", name: "Launch", description: "Two weeks" };

describe("projectChanges", () => {
  it("sends the name and the description in one body when both change", () => {
    expect(projectChanges(item, "Launch 2", "Three weeks")).toEqual({ name: "Launch 2", description: "Three weeks" });
  });

  it("sends only the field that changed", () => {
    expect(projectChanges(item, "Launch", "Three weeks")).toEqual({ description: "Three weeks" });
    expect(projectChanges(item, "Launch 2", "Two weeks")).toEqual({ name: "Launch 2" });
  });

  it("returns nothing when neither field changed", () => {
    expect(projectChanges(item, "Launch", "Two weeks")).toBeUndefined();
  });
});
