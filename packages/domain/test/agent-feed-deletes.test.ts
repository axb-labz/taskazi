import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";

describe("the change feed and deleted cards", () => {
  it("tells an agent when a person deletes a card, with the card's title", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Draft pricing", status: "ready" });
    const key = board.createAgentKey("Codex");
    const principal = board.agentForToken(key.token)!;
    board.deleteTask(project.id, task.id, "human");
    expect(board.agentChanges(principal)).toMatchObject([{ kind: "deleted", subject: "Draft pricing", project: project.name }]);

    expect(board.agentChanges(principal)).toEqual([]);
    board.db.close();
  });

  it("does not tell an agent about a card it deleted itself", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Obsolete", status: "ready" });
    const key = board.createAgentKey("Codex");
    const principal = board.agentForToken(key.token)!;
    board.deleteTask(project.id, task.id, principal.actor);
    expect(board.agentChanges(principal)).toEqual([]);
    board.db.close();
  });
});
