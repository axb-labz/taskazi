import { describe, expect, it } from "vitest";
import { Board } from "../../../packages/domain/src/board.js";
import { app } from "../src/app.js";

const origin = { origin: "http://127.0.0.1:4179", host: "127.0.0.1:4179" };

describe("backup import API", () => {
  it("imports a backup posted as raw bytes and reports what it added", async () => {
    const source = new Board(":memory:");
    source.createTask(source.projects[0].id, { title: "Carried over", status: "ready" });
    const target = new Board(":memory:");
    const server = app(target);
    const response = await server.inject({
      method: "POST",
      url: "/api/import",
      headers: { ...origin, "content-type": "application/octet-stream" },
      payload: source.exportDatabase(),
    });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ projects: 1, tasks: 1, canvasItems: 0 });
    expect(target.tasks.map((task) => task.title)).toContain("Carried over");
  });

  it("refuses a body that is not a backup, with the reason", async () => {
    const server = app(new Board(":memory:"));
    const response = await server.inject({
      method: "POST",
      url: "/api/import",
      headers: { ...origin, "content-type": "application/octet-stream" },
      payload: Buffer.from("not a database"),
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("This file is not a Taskazi backup.");
  });

  it("refuses an import from another site", async () => {
    const server = app(new Board(":memory:"));
    const response = await server.inject({
      method: "POST",
      url: "/api/import",
      headers: { host: "evil.example:4179", origin: "http://evil.example:4179", "content-type": "application/octet-stream" },
      payload: Buffer.from("x"),
    });
    expect(response.statusCode).toBe(403);
  });
});
