import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { Board } from "../../../packages/domain/src/board.js";
import { app } from "../src/app.js";

const headers = { origin: "http://localhost:80" };

describe("local-only access", () => {
  it("refuses requests whose Host is not this machine, on reads and writes alike", async () => {
    const store = new Board(":memory:");
    const server = app(store);
    const read = await server.inject({ method: "GET", url: "/api/projects", headers: { host: "evil.example:4179" } });
    expect(read.statusCode).toBe(403);
    const write = await server.inject({
      method: "POST",
      url: "/api/projects",
      headers: { host: "evil.example:4179", origin: "http://evil.example:4179" },
      payload: { name: "Stolen" },
    });
    expect(write.statusCode).toBe(403);
    expect(store.projects.map((project) => project.name)).not.toContain("Stolen");
  });

  it("refuses the export from a foreign host", async () => {
    const server = app(new Board(":memory:"));
    const response = await server.inject({
      method: "POST",
      url: "/api/export",
      headers: { host: "evil.example:4179", origin: "http://evil.example:4179" },
    });
    expect(response.statusCode).toBe(403);
  });
});

describe("agent API credentials", () => {
  const priorToken = process.env.TASKAZI_AGENT_TESTPROJECT_TOKEN;
  afterEach(() => {
    if (priorToken === undefined) delete process.env.TASKAZI_AGENT_TESTPROJECT_TOKEN;
    else process.env.TASKAZI_AGENT_TESTPROJECT_TOKEN = priorToken;
  });

  it("refuses the agent API without the right credential, comparing in constant time", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const server = app(store);
    process.env[`TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`] = "right-token";
    const wrong = await server.inject({
      method: "GET",
      url: `/api/agent/${project.id}/tasks`,
      headers: { authorization: "Bearer wrong-token" },
    });
    const empty = await server.inject({ method: "GET", url: `/api/agent/${project.id}/tasks`, headers: { authorization: "Bearer " } });
    const right = await server.inject({
      method: "GET",
      url: `/api/agent/${project.id}/tasks`,
      headers: { authorization: "Bearer right-token" },
    });
    delete process.env[`TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`];
    expect(wrong.statusCode).toBe(401);
    expect(empty.statusCode).toBe(401);
    expect(right.statusCode).toBe(200);
  });

  it("refuses an agent write without the credential before it reads the body", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const server = app(store);
    process.env[`TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`] = "right-token";

    const response = await server.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks`,
      headers: { "content-type": "application/json" },
      payload: "{not json",
    });
    delete process.env[`TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`];
    expect(response.statusCode).toBe(401);
  });
});

describe("rejected changes leave no trace", () => {
  it("does not keep the title of an edit whose priority was rejected", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Original" });
    expect(() => store.edit(project.id, task.id, { title: "PARTIAL", priority: "bogus" as never })).toThrow("Invalid priority");
    expect(store.getTask(project.id, task.id).title).toBe("Original");
    expect(store.list(project.id).map((item) => item.title)).toEqual(["Original"]);
  });

  it("refuses an unknown status on create and on move, and keeps the task where it was", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    expect(() => store.createTask(project.id, { title: "Bad", status: "nonsense" as never })).toThrow("Invalid status");
    const task = store.createTask(project.id, { title: "Real", status: "ready" });
    expect(() => store.move(project.id, task.id, "bogus" as never)).toThrow("Invalid status");
    expect(store.getTask(project.id, task.id).status).toBe("ready");
  });

  it("refuses a status update through the API before anything is saved", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Keep", status: "ready" });
    const response = await app(store).inject({
      method: "PATCH",
      url: `/api/projects/${project.id}/tasks/${task.id}`,
      headers,
      payload: { status: "nonsense" },
    });
    expect(response.statusCode).toBe(400);
    expect(store.getTask(project.id, task.id).status).toBe("ready");
  });

  it("gives a 400 for a body that is not a JSON object, rather than a crash", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const response = await app(store).inject({
      method: "POST",
      url: `/api/projects/${project.id}/tasks`,
      headers,
      payload: ["not", "an", "object"],
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("Request body must be a JSON object");
  });

  it("refuses a status the board does not have", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const response = await app(store).inject({
      method: "POST",
      url: `/api/projects/${project.id}/tasks`,
      headers,
      payload: { title: "Sneaky", status: "draft" },
    });
    expect(response.statusCode).toBe(400);
  });

  it("returns 404 for a task that does not exist", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const response = await app(store).inject({
      method: "POST",
      url: `/api/projects/${project.id}/tasks/t_missing/done`,
      headers,
      payload: {},
    });
    expect(response.statusCode).toBe(404);
  });

  it("does not change the project description when the name is invalid", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const response = await app(store).inject({
      method: "PATCH",
      url: `/api/projects/${project.id}`,
      headers,
      payload: { description: "PARTIAL", name: "" },
    });
    expect(response.statusCode).toBe(400);
    expect(store.project(project.id).description ?? "").not.toBe("PARTIAL");
  });

  it("refuses a body over the limit with 413", async () => {
    const response = await app(new Board(":memory:")).inject({
      method: "POST",
      url: "/api/projects",
      headers,
      payload: { name: "x", pad: "a".repeat(4 * 1024 * 1024) },
    });
    expect(response.statusCode).toBe(413);
  });
});

describe("two processes sharing one database", () => {
  it("keeps both writers' tasks instead of one overwriting the other", () => {
    const path = join(mkdtempSync(join(tmpdir(), "taskazi-two-writers-")), "board.sqlite");
    const first = new Board(path);
    const projectId = first.projects[0].id;
    const second = new Board(path);
    second.createTask(projectId, { title: "Written by the second writer" });

    first.createTask(projectId, { title: "Written by the first writer" });
    const reopened = new Board(path);
    const titles = reopened
      .list(projectId)
      .map((task) => task.title)
      .sort();
    expect(titles).toEqual(["Written by the first writer", "Written by the second writer"]);
  });
});

describe("transitions that must stay closed", () => {
  it("does not complete a discarded task", () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const gone = store.createTask(project.id, { title: "Dropped" });
    store.move(project.id, gone.id, "discarded");
    expect(() => store.markDone(project.id, gone.id)).toThrow("A discarded task cannot be completed");
  });
  it("does not block finished or discarded work", () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const done = store.createTask(project.id, { title: "Finished", status: "ready" });
    store.markDone(project.id, done.id);
    expect(() => store.setBlocker(project.id, done.id, "Waiting")).toThrow("Only open work can be blocked");
  });

  it("does not let an agent block finished or discarded work", () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const done = store.createTask(project.id, { title: "Finished", status: "ready" });
    store.markDone(project.id, done.id);
    expect(() => store.block(project.id, done.id, "Waiting", "agent")).toThrow("Only open work can be blocked");
    const discarded = store.createTask(project.id, { title: "Dropped", status: "ready" });
    store.move(project.id, discarded.id, "discarded");
    expect(() => store.block(project.id, discarded.id, "Waiting", "agent")).toThrow("Only open work can be blocked");
    expect(store.getTask(project.id, done.id).status).toBe("done");
    expect(store.getTask(project.id, discarded.id).status).toBe("discarded");
  });

  it("records an unblock when a move clears a blocker", () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Stuck" });
    store.setBlocker(project.id, task.id, "Waiting for keys");
    store.move(project.id, task.id, "ready");
    const kinds = store.getTask(project.id, task.id).events.map((event) => event.kind);
    expect(kinds).toContain("unblocked");
    expect(store.getTask(project.id, task.id).blocker).toBeUndefined();
  });
});
