import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";
import { readVersion } from "../../../packages/domain/src/persistence.js";

const origin = { origin: "http://localhost:80" };

describe("task routes", () => {
  it("block, move and delete a task through the API", async () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Pricing copy", status: "ready" });
    const server = app(board);
    try {
      const blocked = await server.inject({
        method: "POST",
        url: `/api/projects/${project.id}/tasks/${task.id}/blocker`,
        headers: origin,
        payload: { reason: "Waiting for finance" },
      });
      expect(blocked.statusCode).toBe(200);
      expect(board.getTask(project.id, task.id)).toMatchObject({ status: "inbox", blocker: "Waiting for finance" });

      const moved = await server.inject({
        method: "PATCH",
        url: `/api/projects/${project.id}/tasks/${task.id}`,
        headers: origin,
        payload: { status: "in_progress" },
      });
      expect(moved.statusCode).toBe(200);
      expect(board.getTask(project.id, task.id)).toMatchObject({ status: "in_progress", blocker: undefined });

      const deleted = await server.inject({ method: "DELETE", url: `/api/projects/${project.id}/tasks/${task.id}`, headers: origin });
      expect(deleted.statusCode).toBe(200);
      expect(board.list(project.id)).toHaveLength(0);
    } finally {
      await server.close();
      board.db.close();
    }
  });

  it("refuses a status change that also carries other fields, and changes nothing", async () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Mixed", status: "ready" });
    const server = app(board);
    try {
      const response = await server.inject({
        method: "PATCH",
        url: `/api/projects/${project.id}/tasks/${task.id}`,
        headers: origin,
        payload: { status: "review", title: "Renamed" },
      });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ error: "Send a status change on its own, without other fields" });
      expect(board.getTask(project.id, task.id)).toMatchObject({ status: "ready", title: "Mixed" });
    } finally {
      await server.close();
      board.db.close();
    }
  });

  it("says which board version a write produced, so the page can tell whether its own write was the only change", async () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Versioned", status: "ready" });
    const server = app(board);
    try {
      const response = await server.inject({
        method: "PATCH",
        url: `/api/projects/${project.id}/tasks/${task.id}`,
        headers: origin,
        payload: { priority: "high" },
      });
      expect(response.statusCode).toBe(200);
      expect(response.headers["x-taskazi-version"]).toBe(String(readVersion(board.db)));
      expect(response.json()).toMatchObject({ id: task.id, priority: "high" });
    } finally {
      await server.close();
      board.db.close();
    }
  });

  it("refuses a search that repeats a filter, rather than failing on the server", async () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    board.createTask(project.id, { title: "Searchable", status: "ready" });
    const server = app(board);
    try {
      const response = await server.inject({ method: "GET", url: `/api/projects/${project.id}/search?query=a&query=b`, headers: origin });
      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ error: "Search filters must each be given once" });
    } finally {
      await server.close();
      board.db.close();
    }
  });

  it("refuses task writes that arrive without an Origin header", async () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Guarded", status: "ready" });
    const server = app(board);
    try {
      const blocked = await server.inject({
        method: "POST",
        url: `/api/projects/${project.id}/tasks/${task.id}/blocker`,
        payload: { reason: "Nope" },
      });
      expect(blocked.statusCode).toBe(403);
      const deleted = await server.inject({ method: "DELETE", url: `/api/projects/${project.id}/tasks/${task.id}` });
      expect(deleted.statusCode).toBe(403);
      expect(board.getTask(project.id, task.id).status).toBe("ready");
    } finally {
      await server.close();
      board.db.close();
    }
  });
});
