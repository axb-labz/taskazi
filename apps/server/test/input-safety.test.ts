import { afterEach, describe, expect, it } from "vitest";
import { Board } from "../../../packages/domain/src/board.js";
import { app } from "../src/app.js";

const human = { origin: "http://localhost:80" };
const envKeys: string[] = [];
function agentCredential(projectId: string, token = "secret-for-audit") {
  const key = `TASKAZI_AGENT_${projectId.toUpperCase()}_TOKEN`;
  process.env[key] = token;
  envKeys.push(key);
  return { authorization: `Bearer ${token}` };
}
afterEach(() => {
  for (const key of envKeys.splice(0)) delete process.env[key];
});

describe("agent routes cannot be reached without the credential", () => {
  it("refuses a percent-encoded agent path with no token, on read and on claim", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Secret", status: "ready" });
    const server = app(store);
    const list = await server.inject({ method: "GET", url: `/api/%61gent/${project.id}/tasks` });
    expect(list.statusCode).toBe(401);
    const claim = await server.inject({
      method: "POST",
      url: `/api/%61gent/${project.id}/tasks/${task.id}/claim`,
      headers: human,
      payload: {},
    });
    expect(claim.statusCode).toBe(401);
    expect(store.getTask(project.id, task.id).status).toBe("ready");
  });
});

describe("creating tasks only sets the fields they name", () => {
  it("refuses a body that names an existing task id, and leaves that task alone", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const other = store.createProject("Other");
    const victim = store.createTask(other.id, { title: "Keep me" });
    const server = app(store);
    const response = await server.inject({
      method: "POST",
      url: `/api/projects/${project.id}/tasks`,
      headers: human,
      payload: { id: victim.id, projectId: other.id, title: "Overwrite" },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error).toBe("Unknown field: id");
    expect(store.getTask(other.id, victim.id).title).toBe("Keep me");
  });

  it("will not create a task that is already claimed, finished or blocked", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const server = app(store);
    for (const body of [
      { title: "Pre-claimed", status: "in_progress" },
      { title: "Pre-done", status: "done" },
      { title: "Pre-blocked", blocker: "stuck" },
    ]) {
      const response = await server.inject({ method: "POST", url: `/api/projects/${project.id}/tasks`, headers: human, payload: body });
      expect(response.statusCode).toBe(400);
    }
    expect(store.list(project.id).filter((task) => task.title.startsWith("Pre-"))).toHaveLength(0);
  });

  it("gives each new task a free position in its column, even after a delete", () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const a = store.createTask(project.id, { title: "A", status: "ready" });
    const b = store.createTask(project.id, { title: "B", status: "ready" });
    store.createTask(project.id, { title: "C", status: "ready" });
    store.deleteTask(project.id, b.id);
    const d = store.createTask(project.id, { title: "D", status: "ready" });
    const positions = store
      .list(project.id)
      .filter((task) => task.status === "ready")
      .map((task) => task.position);
    expect(new Set(positions).size).toBe(positions.length);
    expect(d.position).not.toBe(store.getTask(project.id, a.id).position);
  });
});

describe("inputs are checked", () => {
  it("rejects blank or non-text titles and bad labels on edit, storing nothing", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Real title" });
    const server = app(store);
    for (const payload of [{ title: "   " }, { title: 42 }, { labels: "urgent" }, { labels: [1, 2] }]) {
      const response = await server.inject({
        method: "PATCH",
        url: `/api/projects/${project.id}/tasks/${task.id}`,
        headers: human,
        payload,
      });
      expect(response.statusCode).toBe(400);
    }
    expect(store.getTask(project.id, task.id)).toMatchObject({ title: "Real title", labels: [] });

    const search = await server.inject({ method: "GET", url: `/api/projects/${project.id}/search?query=Real` });
    expect(search.statusCode).toBe(200);
  });

  it("refuses a project edit with a bad name, and changes nothing else in it", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    store.renameProject(project.id, "Launch");
    const server = app(store);
    const response = await server.inject({
      method: "PATCH",
      url: `/api/projects/${project.id}`,
      headers: human,
      payload: { name: "x".repeat(81), description: "Changed description" },
    });
    expect(response.statusCode).toBe(400);
    expect(store.project(project.id)).toMatchObject({ name: "Launch", description: "" });
  });

  it("answers a missing or wrong-typed field with a 400, not a server error", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Reviewed" });
    store.move(project.id, task.id, "review");
    const server = app(store);
    const credential = agentCredential(project.id);
    const cases = [
      { method: "POST", url: `/api/projects/${project.id}/tasks`, payload: { title: 42 } },
      { method: "POST", url: `/api/projects/${project.id}/reorder`, payload: { status: "ready" } },
      { method: "POST", url: `/api/projects/${project.id}/tasks/${task.id}/revise`, payload: {} },
      { method: "POST", url: `/api/agent/${project.id}/tasks/${task.id}/move`, payload: { status: 7 } },
    ];
    for (const { method, url, payload } of cases) {
      const response = await server.inject({
        method: method as "POST",
        url,
        headers: url.includes("/agent/") ? credential : human,
        payload,
      });
      expect(response.statusCode, url).toBe(400);
    }
  });

  it("refuses an agent block with an empty reason", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Work", status: "ready" });
    store.claim(project.id, task.id, "agent");
    const server = app(store);
    const credential = agentCredential(project.id);
    const response = await server.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${task.id}/block`,
      headers: credential,
      payload: { reason: "" },
    });
    expect(response.statusCode).toBe(400);
    expect(store.getTask(project.id, task.id).status).toBe("in_progress");
  });
});
