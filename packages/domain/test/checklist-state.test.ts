import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";
import { normalizeChecklist } from "../src/task-shape.js";

describe("checklist states", () => {
  it("stores to do, in progress and done, and keeps checked in step with done", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Checklist" });
    board.edit(project.id, task.id, {
      checklist: [{ text: "Draft", state: "doing" }, { text: "Review", state: "done" }, { text: "Ship" }],
    });
    const items = board.getTask(project.id, task.id).checklist;
    expect(items.map((item) => [item.state, item.checked])).toEqual([
      ["doing", false],
      ["done", true],
      ["todo", false],
    ]);
    board.db.close();
  });

  it("maps older done or not-done items onto states, and plain text to do", () => {
    expect(
      normalizeChecklist([{ text: "Old done", checked: true }, { text: "Old open", checked: false }, "Plain"]).map((item) => item.state),
    ).toEqual(["done", "todo", "todo"]);
  });

  it("refuses an unknown state", () => {
    expect(() => normalizeChecklist([{ text: "Bad", state: "blocked" }])).toThrow("Invalid checklist");
  });
});
