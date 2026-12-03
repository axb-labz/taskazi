import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";

describe("rich task content API boundary", () => {
  it("accepts safe references and rejects unsafe description payloads before persistence", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "API content" });
    const server = app(store);
    const headers = { origin: "http://localhost:80" };

    const unsafe = await server.inject({
      method: "PATCH",
      url: `/api/projects/${project.id}/tasks/${task.id}`,
      headers,
      payload: { description: [{ type: "link", url: "javascript:alert(1)", children: [{ text: "run" }] }] },
    });
    expect(unsafe.statusCode).toBe(400);

    expect(store.getTask(project.id, task.id).description ?? []).toEqual([]);

    const safe = await server.inject({
      method: "PATCH",
      url: `/api/projects/${project.id}/tasks/${task.id}`,
      headers,
      payload: {
        description: [
          { type: "paragraph", children: [{ text: "Read this first" }] },
          { type: "link", url: "https://example.com", children: [{ text: "Home" }] },
          { type: "image", url: "https://example.com/diagram.png", alt: "Diagram" },
        ],
      },
    });
    expect(safe.statusCode).toBe(200);
    expect((safe.json() as { description: unknown }).description).toMatchObject([
      { type: "paragraph" },
      { type: "link", url: "https://example.com" },
      { type: "image", url: "https://example.com/diagram.png", alt: "Diagram" },
    ]);
    for (const description of [
      [{ type: "paragraph", children: [{ text: "bad\u0000text" }] }],
      [{ type: "paragraph", children: [{ text: "bad\ntext" }] }],
      [{ type: "image", url: "https://example.com/image.png", alt: "bad\talt" }],
      [{ type: "paragraph", children: [] }],
      [{ type: "link", url: "https://example.com", children: [] }],
    ]) {
      const rejected = await server.inject({
        method: "PATCH",
        url: `/api/projects/${project.id}/tasks/${task.id}`,
        headers,
        payload: { description },
      });
      expect(rejected.statusCode).toBe(400);
    }
    await server.close();
    store.db.close();
  });

  it("marks every API response no-store so auth and mutable project data cannot be browser-cached", async () => {
    const store = new Board(":memory:");
    const server = app(store);
    const response = await server.inject({ method: "GET", url: "/api/projects" });
    expect(response.headers["cache-control"]).toBe("no-store");
    await server.close();
    store.db.close();
  });
});
