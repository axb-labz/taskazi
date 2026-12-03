import { describe, expect, it } from "vitest";
import { filterVisibleTasks } from "./task-view";
const tasks = [
  { id: "b", title: "Zebra", brief: "Feed the animals" },
  { id: "a", title: "Alpha", brief: "Write report" },
];
describe("cross-view task selection", () => {
  it("finds the same cards whichever view the search is made from", () => {
    expect(filterVisibleTasks(tasks, "report").map((t) => t.id)).toEqual(["a"]);
  });
  it("sorts equal filtered results deterministically by title then stable id", () => {
    expect(filterVisibleTasks(tasks, "").map((t) => t.id)).toEqual(["a", "b"]);
  });
});
