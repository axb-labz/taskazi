import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";

function rowsChanged(board: Board, work: () => void): number {
  const before = Number((board.db.prepare("SELECT total_changes() AS n").get() as { n: number }).n);
  work();
  return Number((board.db.prepare("SELECT total_changes() AS n").get() as { n: number }).n) - before;
}

describe("persistence", () => {
  it("writes only the rows a change touches, not the whole board", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const ids = Array.from({ length: 200 }, (_, index) => board.createTask(project.id, { title: `Task ${index}`, status: "ready" }).id);

    const changed = rowsChanged(board, () => board.move(project.id, ids[10], "review"));
    expect(changed).toBeLessThanOrEqual(4);
  });

  it("keeps the activity history complete across reopen and later changes", () => {
    const path = `${process.env.TMPDIR ?? "/tmp"}/taskazi-history-${Date.now()}.sqlite`;
    const board = new Board(path);
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "History", status: "ready" });
    board.claim(project.id, task.id, "agent");
    board.update(project.id, task.id, "Halfway", "agent");
    board.db.close();
    const reopened = new Board(path);
    reopened.move(project.id, task.id, "review");
    const stored = reopened.db.prepare("SELECT COUNT(*) AS n FROM activity WHERE task_id=?").get(task.id) as { n: number };
    expect(stored.n).toBe(reopened.getTask(project.id, task.id).events.length);
    expect(stored.n).toBeGreaterThanOrEqual(3);
    reopened.db.close();
  });

  it("keeps started work when a task is replaced in memory and saved again", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Attempts", status: "ready" });
    board.claim(project.id, task.id, "agent");
    board.update(project.id, task.id, "Still going", "agent");

    board.edit(project.id, task.id, { title: "Attempts renamed" });
    expect(
      (board.db.prepare("SELECT COUNT(*) AS n FROM activity WHERE task_id=? AND kind='claimed'").get(task.id) as { n: number }).n,
    ).toBe(1);
    expect(board.db.prepare("SELECT status FROM tasks WHERE id=?").get(task.id)).toEqual({ status: "in_progress" });
  });
});
