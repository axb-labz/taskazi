import { describe, expect, it } from "vitest";
import { columnOrder } from "./column-order";

const tasks = [
  { id: "a", status: "ready" },
  { id: "b", status: "ready" },
  { id: "c", status: "review" },
  { id: "d", status: "ready" },
];

describe("columnOrder", () => {
  it("puts the dropped order first and keeps any card it did not name at the end", () => {
    expect(columnOrder(tasks, "ready", ["d", "a"])).toEqual(["d", "a", "b"]);
  });

  it("ignores ids from other columns", () => {
    expect(columnOrder(tasks, "ready", ["c", "b"])).toEqual(["b", "a", "d"]);
  });
});
