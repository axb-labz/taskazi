import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { rmSync } from "node:fs";
import { Board } from "../src/board.js";

describe("task schedule", () => {
  it("stores a start and due date and keeps them across reopen", () => {
    const path = join(tmpdir(), `taskazi-schedule-${Date.now()}.sqlite`);
    const board = new Board(path);
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Design sprint", status: "ready", startDate: "2026-12-01", dueDate: "2026-12-04" });
    board.db.close();
    const reopened = new Board(path);
    expect(reopened.getTask(project.id, task.id)).toMatchObject({ startDate: "2026-12-01", dueDate: "2026-12-04" });
    reopened.db.close();
    rmSync(path, { force: true });
  });

  it("refuses a start date after the due date, on create and on edit", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    expect(() => board.createTask(project.id, { title: "Backwards", startDate: "2026-12-05", dueDate: "2026-12-04" })).toThrow(
      "Start date must be on or before the due date",
    );
    const task = board.createTask(project.id, { title: "Forward", status: "ready", startDate: "2026-12-01", dueDate: "2026-12-04" });
    expect(() => board.edit(project.id, task.id, { dueDate: "2026-11-30" })).toThrow("Start date must be on or before the due date");
    expect(board.getTask(project.id, task.id).dueDate).toBe("2026-12-04");
    board.edit(project.id, task.id, { startDate: null, dueDate: "2026-11-30" });
    expect(board.getTask(project.id, task.id)).toMatchObject({ startDate: undefined, dueDate: "2026-11-30" });
    board.db.close();
  });

  it("rejects malformed start dates", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    expect(() => board.createTask(project.id, { title: "Bad", startDate: "2026-02-31" })).toThrow("Invalid start date");
    board.db.close();
  });
});
