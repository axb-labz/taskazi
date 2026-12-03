import { describe, expect, it } from "vitest";
import { scopeOf } from "./load-scope";

describe("scopeOf", () => {
  it("reloads only the cards after a card changes", () => {
    expect(scopeOf("PATCH", "/api/projects/p1/tasks/t1")).toBe("tasks");
    expect(scopeOf("POST", "/api/projects/p1/tasks/t1/notes")).toBe("tasks");
    expect(scopeOf("POST", "/api/projects/p1/reorder")).toBe("tasks");
  });

  it("reloads only the whiteboard after a whiteboard item changes", () => {
    expect(scopeOf("PATCH", "/api/projects/p1/canvas/items/c1")).toBe("canvas");
    expect(scopeOf("POST", "/api/projects/p1/canvas/items")).toBe("canvas");
  });

  it("reloads everything when a card is deleted, since its whiteboard items go with it", () => {
    expect(scopeOf("DELETE", "/api/projects/p1/tasks/t1")).toBe("all");
  });

  it("reloads everything for a project change", () => {
    expect(scopeOf("PATCH", "/api/projects/p1")).toBe("all");
    expect(scopeOf("POST", "/api/projects")).toBe("all");
    expect(scopeOf("DELETE", "/api/projects/p1")).toBe("all");
  });
});
