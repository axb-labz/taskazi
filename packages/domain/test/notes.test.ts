import { describe, it, expect } from "vitest";
import { Board } from "../src/board.js";

describe("notes on a card", () => {
  it("records a remark under the name of whoever left it, and leaves the card where it was", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Check the copy", status: "ready" });
    board.addNote(project.id, task.id, "  Ask finance about the VAT rate  ", "human");
    board.addNote(project.id, task.id, "Copy checked against the brief", "agent:Claude Code");
    const after = board.getTask(project.id, task.id);
    expect(after.status).toBe("ready");
    const notes = after.events.filter((event) => event.kind === "note");
    expect(notes.map((event) => [event.actor, event.text])).toEqual([
      ["human", "Ask finance about the VAT rate"],
      ["agent:Claude Code", "Copy checked against the brief"],
    ]);
    board.db.close();
  });

  it("refuses an empty remark and one longer than the limit", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Remarks" });
    expect(() => board.addNote(project.id, task.id, "   ")).toThrow("Comment is required");
    expect(() => board.addNote(project.id, task.id, "x".repeat(2001))).toThrow();
    expect(board.getTask(project.id, task.id).events.some((event) => event.kind === "note")).toBe(false);
    board.db.close();
  });
});
