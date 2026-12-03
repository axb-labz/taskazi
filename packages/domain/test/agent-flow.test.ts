import { describe, it, expect } from "vitest";
import { Board } from "../src/board.js";

describe("agents use the same card rules as people", () => {
  const setup = () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    return { board, projectId: project.id };
  };
  const AGENT = "agent:Claude Code";

  it("starts a card, reports progress, and completes it, with every step named after the agent", () => {
    const { board, projectId } = setup();
    const task = board.createTask(projectId, { title: "Build the page", status: "ready" }, AGENT);
    board.claim(projectId, task.id, AGENT);
    board.update(projectId, task.id, "Layout done", AGENT);
    const done = board.markDone(projectId, task.id, AGENT, "Marked done. Shipped");
    expect(done.status).toBe("done");
    const actors = new Set(done.events.map((event) => event.actor));
    expect([...actors]).toEqual(expect.arrayContaining([AGENT]));
    expect(done.events.find((event) => event.kind === "claimed")?.actor).toBe(AGENT);
    board.db.close();
  });

  it("moves a card to any column, including Review and Done", () => {
    const { board, projectId } = setup();
    const task = board.createTask(projectId, { title: "Any column" }, AGENT);
    expect(board.move(projectId, task.id, "review", AGENT).status).toBe("review");
    expect(board.move(projectId, task.id, "in_progress", AGENT).status).toBe("in_progress");
    expect(board.move(projectId, task.id, "done", AGENT).status).toBe("done");
    board.db.close();
  });

  it("clears a block, including one a person set, and deletes a card", () => {
    const { board, projectId } = setup();
    const task = board.createTask(projectId, { title: "Blocked by a person" }, "human");
    board.setBlocker(projectId, task.id, "Waiting for the design", "human");
    expect(board.clearBlock(projectId, task.id, AGENT).blocker).toBeUndefined();
    board.deleteTask(projectId, task.id);
    expect(board.tasks.some((item) => item.id === task.id)).toBe(false);
    board.db.close();
  });

  it("releases a card it started, back to Ready", () => {
    const { board, projectId } = setup();
    const task = board.createTask(projectId, { title: "Give it back" }, AGENT);
    board.claim(projectId, task.id, AGENT);
    expect(board.release(projectId, task.id, AGENT).status).toBe("ready");
    board.db.close();
  });
});
