import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";

const origin = { origin: "http://localhost:80" };

describe("API", () => {
  it("exports a full SQLite backup", async () => {
    const store = new Board(":memory:");
    const f = app(store);
    const result = await f.inject({ method: "POST", url: "/api/export", headers: origin });
    expect(result.statusCode).toBe(200);
    expect(result.headers["content-type"]).toContain("application/vnd.sqlite3");
    expect(result.rawPayload.subarray(0, 15).toString()).toBe("SQLite format 3");
    expect(result.rawPayload[15]).toBe(0);
    await f.close();
    store.db.close();
  });

  it("creates projects through the API", async () => {
    const store = new Board(":memory:");
    const f = app(store);
    const created = await f.inject({ method: "POST", url: "/api/projects", headers: origin, payload: { name: "Launch" } });
    expect(created.statusCode).toBe(200);
    expect(store.projects.some((project) => project.name === "Launch")).toBe(true);
    await f.close();
    store.db.close();
  });

  it("accepts a DELETE sent with a JSON content type and no body", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Delete me", status: "ready" });
    const f = app(store);
    const response = await f.inject({
      method: "DELETE",
      url: `/api/projects/${project.id}/tasks/${task.id}`,
      headers: { ...origin, "content-type": "application/json" },
    });
    expect(response.statusCode).toBe(200);
    expect(store.list(project.id)).toHaveLength(0);
    await f.close();
    store.db.close();
  });

  it("rejects writes that arrive without an Origin header", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const f = app(store);
    const response = await f.inject({
      method: "POST",
      url: `/api/projects/${project.id}/tasks`,
      headers: { host: "localhost" },
      payload: { title: "No origin" },
    });
    expect(response.statusCode).toBe(403);
    expect(store.list(project.id)).toHaveLength(0);
    await f.close();
    store.db.close();
  });

  it("keeps agent credentials scoped to their own project", async () => {
    const store = new Board(":memory:");
    const project = store.createProject("test");
    const key = `TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`;
    process.env[key] = "secret";
    const f = app(store);
    const own = await f.inject({ method: "GET", url: `/api/agent/${project.id}/tasks`, headers: { authorization: "Bearer secret" } });
    expect(own.statusCode).toBe(200);
    const other = await f.inject({ method: "GET", url: "/api/agent/p_other/tasks", headers: { authorization: "Bearer secret" } });
    expect(other.statusCode).toBe(401);
    await f.close();
    store.db.close();
    delete process.env[key];
  });
});
