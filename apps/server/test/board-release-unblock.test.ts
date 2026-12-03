import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";

const origin = { origin: "http://localhost:80" };

describe("a person releases work and clears a block from the board", () => {
  it("puts started work back to Ready, and clears a blocker", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const card = store.createTask(project.id, { title: "Started work", status: "ready" });
    store.claim(project.id, card.id, "agent:Claude Code");
    const server = app(store);
    try {
      const released = await server.inject({
        method: "POST",
        url: `/api/projects/${project.id}/tasks/${card.id}/release`,
        headers: origin,
        payload: {},
      });
      expect(released.statusCode).toBe(200);
      expect(released.json().status).toBe("ready");

      store.setBlocker(project.id, card.id, "Waiting for a person");
      const unblocked = await server.inject({
        method: "POST",
        url: `/api/projects/${project.id}/tasks/${card.id}/unblock`,
        headers: origin,
        payload: {},
      });
      expect(unblocked.statusCode).toBe(200);
      expect(unblocked.json().blocker).toBeUndefined();
    } finally {
      await server.close();
      store.db.close();
    }
  });
});
