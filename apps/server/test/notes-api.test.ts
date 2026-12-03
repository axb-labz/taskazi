import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";

const origin = { origin: "http://localhost:80" };

describe("notes over the API", () => {
  it("records a person's note from the board, and an agent's note under the key's name", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const card = store.createTask(project.id, { title: "Remarks", status: "ready" });
    const key = store.createAgentKey("Claude Code");
    const server = app(store);
    try {
      const human = await server.inject({
        method: "POST",
        url: `/api/projects/${project.id}/tasks/${card.id}/notes`,
        headers: origin,
        payload: { text: "Check with legal" },
      });
      expect(human.statusCode).toBe(200);
      const agent = await server.inject({
        method: "POST",
        url: `/api/agent/${project.id}/tasks/${card.id}/note`,
        headers: { authorization: `Bearer ${key.token}` },
        payload: { text: "Legal replied: no change needed" },
      });
      expect(agent.statusCode).toBe(200);
      const notes = store.getTask(project.id, card.id).events.filter((event) => event.kind === "note");
      expect(notes.map((event) => [event.actor, event.text])).toEqual([
        ["human", "Check with legal"],
        ["agent:Claude Code", "Legal replied: no change needed"],
      ]);
    } finally {
      await server.close();
      store.db.close();
    }
  });
});
