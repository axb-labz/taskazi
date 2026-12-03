import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { rmSync } from "node:fs";
import { Board } from "../src/board.js";

describe("human task editing", () => {
  it("lets a human move a task into any column, including In progress, Review and Discarded", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Write brief", status: "inbox" });
    for (const status of ["in_progress", "review", "discarded", "ready"] as const) {
      expect(board.move(project.id, task.id, status).status).toBe(status);
    }
    board.db.close();
  });

  it("moving a started task back to Ready, and moving a blocked task, clears the blocker", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Ship", status: "ready" });
    board.claim(project.id, task.id, "agent");
    board.move(project.id, task.id, "ready");
    expect(board.getTask(project.id, task.id).status).toBe("ready");
    board.setBlocker(project.id, task.id, "Waiting on design");
    expect(board.getTask(project.id, task.id)).toMatchObject({ status: "inbox", blocker: "Waiting on design" });
    board.move(project.id, task.id, "ready");
    expect(board.getTask(project.id, task.id).blocker).toBeUndefined();
    board.db.close();
  });

  it("lets a human block any task with a trimmed reason, and clear it again", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Review copy" });
    board.move(project.id, task.id, "review");
    expect(board.setBlocker(project.id, task.id, "  Needs legal sign off  ")).toMatchObject({
      status: "inbox",
      blocker: "Needs legal sign off",
    });
    expect(board.listReady(project.id)).toHaveLength(0);
    expect(() => board.setBlocker(project.id, task.id, "   ")).toThrow("Blocker reason is required");
    board.clearBlock(project.id, task.id);
    expect(board.getTask(project.id, task.id).status).toBe("ready");
    expect(board.getTask(project.id, task.id).events.at(-1)).toMatchObject({ actor: "human", kind: "unblocked" });
    board.db.close();
  });

  it("lets a human mark any task done, not only tasks in review", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Small fix", status: "inbox" });
    expect(board.markDone(project.id, task.id).status).toBe("done");
    expect(board.getTask(project.id, task.id).events.at(-1)).toMatchObject({ actor: "human", kind: "done" });
    board.db.close();
  });

  it("deletes a task with its activity and canvas placement, and keeps the deletion after reopen", () => {
    const path = join(tmpdir(), `taskazi-delete-${Date.now()}.sqlite`);
    const board = new Board(path);
    const project = board.projects[0];
    const keep = board.createTask(project.id, { title: "Keep", status: "ready" });
    const doomed = board.createTask(project.id, { title: "Doomed", status: "ready" });
    board.createCanvasItem(project.id, { kind: "task", taskId: doomed.id, x: 10, y: 10, w: 260, h: 120 });
    board.deleteTask(project.id, doomed.id);
    board.db.close();

    const reopened = new Board(path);
    expect(reopened.list(project.id).map((task) => task.id)).toEqual([keep.id]);
    expect(reopened.db.prepare("SELECT COUNT(*) AS n FROM canvas_items WHERE task_id=?").get(doomed.id)).toEqual({ n: 0 });
    expect(reopened.db.prepare("SELECT COUNT(*) AS n FROM activity WHERE task_id=?").get(doomed.id)).toEqual({ n: 0 });
    reopened.db.close();
  });

  it("lets a human edit a completed task", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Shipped", status: "inbox" });
    board.markDone(project.id, task.id);
    expect(board.edit(project.id, task.id, { title: "Shipped and announced", dueDate: "2026-12-01" })).toMatchObject({
      status: "done",
      title: "Shipped and announced",
      dueDate: "2026-12-01",
    });
    board.db.close();
  });
});

describe("stored descriptions that no longer pass validation", () => {
  it("keeps the saved description through load and unrelated edits, and only checks new descriptions", () => {
    const path = join(tmpdir(), `taskazi-description-keep-${Date.now()}.sqlite`);
    const board = new Board(path);
    const project = board.projects[0];
    const task = board.createTask(project.id, {
      title: "Keep my notes",
      description: [{ type: "paragraph", children: [{ text: "Original note" }] }],
    });

    const stored = JSON.stringify([{ type: "paragraph" }, { type: "paragraph", children: [{ text: "Original note" }] }]);
    board.db.prepare("UPDATE tasks SET description_json=? WHERE id=?").run(stored, task.id);
    board.db.close();

    const reopened = new Board(path);
    expect(reopened.getTask(project.id, task.id).description).toHaveLength(2);
    reopened.edit(project.id, task.id, { title: "Renamed" });
    expect(reopened.db.prepare("SELECT description_json FROM tasks WHERE id=?").get(task.id)).toEqual({ description_json: stored });
    expect(() => reopened.edit(project.id, task.id, { description: [{ type: "paragraph" }] as never })).toThrow("Invalid description");
    reopened.db.close();
    rmSync(path, { force: true });
  });
});
