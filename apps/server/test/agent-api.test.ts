import { afterEach, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";

const origin = { origin: "http://localhost:80" };
const cleanups: (() => void | Promise<void>)[] = [];

afterEach(async () => {
  while (cleanups.length) await cleanups.pop()!();
});

async function setup() {
  const store = new Board(":memory:");
  const project = store.projects[0];
  const key = store.createAgentKey("Claude Code");
  const f = app(store);
  cleanups.push(async () => {
    await f.close();
    store.db.close();
  });
  return { store, f, project, key, auth: { authorization: `Bearer ${key.token}` } };
}

async function listen(f: ReturnType<typeof app>) {
  await f.listen({ host: "127.0.0.1", port: 0 });
  cleanups.push(() => f.close());
  const address = f.server.address();
  if (!address || typeof address === "string") throw Error("No server address");
  return address.port;
}

describe("agent keys", () => {
  it("creates, lists and revokes keys from the board, and never lists a token", async () => {
    const store = new Board(":memory:");
    const f = app(store);
    cleanups.push(async () => {
      await f.close();
      store.db.close();
    });
    const created = await f.inject({ method: "POST", url: "/api/agent-keys", headers: origin, payload: { name: "Codex" } });
    expect(created.statusCode).toBe(200);
    const { id, token } = created.json();
    expect(token).toMatch(/^tzk_/);
    const listed = await f.inject({ method: "GET", url: "/api/agent-keys" });
    expect(listed.body).not.toContain(token);
    expect(listed.json()[0]).toMatchObject({ id, name: "Codex" });

    expect((await f.inject({ method: "DELETE", url: `/api/agent-keys/${id}/remove`, headers: origin })).statusCode).toBe(400);
    expect((await f.inject({ method: "DELETE", url: `/api/agent-keys/${id}`, headers: origin })).statusCode).toBe(200);
    expect((await f.inject({ method: "DELETE", url: `/api/agent-keys/${id}/remove`, headers: origin })).statusCode).toBe(200);
    expect((await f.inject({ method: "GET", url: "/api/agent-keys" })).json()).toEqual([]);
    const after = await f.inject({ method: "GET", url: "/api/agent/projects", headers: { authorization: `Bearer ${token}` } });
    expect(after.statusCode).toBe(401);
  });

  it("refuses an agent that tries to create or revoke keys", async () => {
    const { f, auth, key } = await setup();
    expect((await f.inject({ method: "POST", url: "/api/agent-keys", headers: auth, payload: { name: "Sneaky" } })).statusCode).toBe(403);
    expect((await f.inject({ method: "DELETE", url: `/api/agent-keys/${key.id}`, headers: auth })).statusCode).toBe(403);
  });

  it("refuses a request with an unknown or empty bearer credential", async () => {
    const { f } = await setup();
    for (const authorization of ["Bearer tzk_guess", "Bearer ", "Basic abc", ""]) {
      const response = await f.inject({ method: "GET", url: "/api/agent/projects", headers: { authorization } });
      expect(response.statusCode).toBe(401);
    }
  });

  it("keeps accepting the older per-project environment token", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const name = `TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`;
    process.env[name] = "env-only-token";
    const f = app(store);
    cleanups.push(async () => {
      delete process.env[name];
      await f.close();
      store.db.close();
    });
    const response = await f.inject({
      method: "GET",
      url: `/api/agent/${project.id}/board`,
      headers: { authorization: "Bearer env-only-token" },
    });
    expect(response.statusCode).toBe(200);
  });
});

describe("the agent API, as one flow", () => {
  it("creates, edits, moves, starts and reports on a card, under the key's name", async () => {
    const { f, auth, project, store } = await setup();
    const created = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks`,
      headers: auth,
      payload: { title: "Write the README", brief: "First pass" },
    });
    expect(created.statusCode).toBe(200);
    const taskId = created.json().id;
    expect(created.json().events.at(-1).actor).toBe("agent:Claude Code");

    const edited = await f.inject({
      method: "PATCH",
      url: `/api/agent/${project.id}/tasks/${taskId}`,
      headers: auth,
      payload: { brief: "Second pass" },
    });
    expect(edited.json().brief).toBe("Second pass");

    const moved = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${taskId}/move`,
      headers: auth,
      payload: { status: "ready" },
    });
    expect(moved.json().status).toBe("ready");

    const started = await f.inject({ method: "POST", url: `/api/agent/${project.id}/tasks/${taskId}/claim`, headers: auth, payload: {} });
    expect(started.json().status).toBe("in_progress");

    const progress = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${taskId}/update`,
      headers: auth,
      payload: { text: "Drafted" },
    });
    expect(progress.statusCode).toBe(200);
    expect(store.getTask(project.id, taskId).events.at(-1)).toMatchObject({ actor: "agent:Claude Code", kind: "progress" });
  });

  it("lets any agent finish, or move, a card another agent started", async () => {
    const { f, auth, project, store } = await setup();
    const other = store.createAgentKey("Codex");
    const created = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks`,
      headers: auth,
      payload: { title: "Shared work", status: "ready" },
    });
    const taskId = created.json().id;
    await f.inject({ method: "POST", url: `/api/agent/${project.id}/tasks/${taskId}/claim`, headers: auth, payload: {} });
    const done = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${taskId}/complete`,
      headers: { authorization: `Bearer ${other.token}` },
      payload: { summary: "Finished by the second agent" },
    });
    expect(done.statusCode).toBe(200);
    expect(done.json().status).toBe("done");
    expect(done.json().events.at(-1)).toMatchObject({ actor: "agent:Codex", kind: "done" });
  });

  it("completes a card with a summary, and sends a reviewed card back", async () => {
    const { f, auth, project, store } = await setup();
    const created = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks`,
      headers: auth,
      payload: { title: "Shipped", status: "ready" },
    });
    const taskId = created.json().id;
    await f.inject({ method: "POST", url: `/api/agent/${project.id}/tasks/${taskId}/claim`, headers: auth, payload: {} });
    const completed = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${taskId}/complete`,
      headers: auth,
      payload: { summary: "Login works" },
    });
    expect(completed.json().status).toBe("done");
    expect(completed.json().events.at(-1).text).toBe("Marked done. Login works");

    const second = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks`,
      headers: auth,
      payload: { title: "Reviewed", status: "ready" },
    });
    const reviewed = second.json().id;
    await f.inject({ method: "POST", url: `/api/agent/${project.id}/tasks/${reviewed}/claim`, headers: auth, payload: {} });
    await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${reviewed}/submit`,
      headers: auth,
      payload: { evidence: { summary: "Ready" } },
    });
    const sent = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${reviewed}/revise`,
      headers: auth,
      payload: { note: "Check the empty state" },
    });
    expect(sent.json().status).toBe("ready");
    expect(store.getTask(project.id, reviewed).events.at(-1)).toMatchObject({ actor: "agent:Claude Code", kind: "revision" });
  });

  it("reorders a column for an agent, and refuses a list that leaves a card out", async () => {
    const { f, auth, project, store } = await setup();
    const a = store.createTask(project.id, { title: "A", status: "ready" });
    const b = store.createTask(project.id, { title: "B", status: "ready" });
    const ok = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/reorder`,
      headers: auth,
      payload: { status: "ready", taskIds: [b.id, a.id] },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().map((task: { title: string }) => task.title)).toEqual(["B", "A"]);
    const bad = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/reorder`,
      headers: auth,
      payload: { status: "ready", taskIds: [a.id] },
    });
    expect(bad.statusCode).toBe(400);
  });

  it("lets an agent delete a card and clear a block a person set", async () => {
    const { f, auth, project, store } = await setup();
    const task = store.createTask(project.id, { title: "Blocked by a person", status: "ready" });
    store.setBlocker(project.id, task.id, "Waiting for legal");
    const cleared = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${task.id}/unblock`,
      headers: auth,
      payload: {},
    });
    expect(cleared.statusCode).toBe(200);
    expect(cleared.json().blocker).toBeUndefined();
    const removed = await f.inject({ method: "DELETE", url: `/api/agent/${project.id}/tasks/${task.id}`, headers: auth });
    expect(removed.statusCode).toBe(200);
    expect(store.tasks.some((item) => item.id === task.id)).toBe(false);
  });

  it("lets any agent give up a card that another agent started, back to Ready", async () => {
    const { f, auth, project, store } = await setup();
    const other = store.createAgentKey("Codex");
    const created = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks`,
      headers: auth,
      payload: { title: "Paused", status: "ready" },
    });
    const taskId = created.json().id;
    await f.inject({ method: "POST", url: `/api/agent/${project.id}/tasks/${taskId}/claim`, headers: auth, payload: {} });
    const released = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/tasks/${taskId}/release`,
      headers: { authorization: `Bearer ${other.token}` },
      payload: {},
    });
    expect(released.json().status).toBe("ready");
    expect(store.getTask(project.id, taskId).events.at(-1)).toMatchObject({ actor: "agent:Codex", kind: "released" });
  });

  it("creates a project as an agent, and lists it", async () => {
    const { f, auth, store } = await setup();
    const created = await f.inject({
      method: "POST",
      url: "/api/agent/projects",
      headers: auth,
      payload: { name: "Built by Claude", description: "From a chat" },
    });
    expect(created.statusCode).toBe(200);
    expect(store.projects.some((project) => project.id === created.json().id)).toBe(true);
    const list = await f.inject({ method: "GET", url: "/api/agent/projects", headers: auth });
    expect(list.json().map((project: { name: string }) => project.name)).toContain("Built by Claude");
  });

  it("lets an agent add and move whiteboard notes, but not delete them; a person still can", async () => {
    const { f, auth, project, store } = await setup();
    const created = await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/canvas/items`,
      headers: auth,
      payload: { kind: "sticky", x: 0, y: 0, w: 200, h: 160, text: "Plan" },
    });
    expect(created.statusCode).toBe(200);
    const moved = await f.inject({
      method: "PATCH",
      url: `/api/agent/${project.id}/canvas/items/${created.json().id}`,
      headers: auth,
      payload: { x: 300 },
    });
    expect(moved.json().x).toBe(300);
    const refused = await f.inject({
      method: "DELETE",
      url: `/api/agent/${project.id}/canvas/items/${created.json().id}`,
      headers: auth,
    });
    expect(refused.statusCode).toBe(404);
    expect(store.listCanvas(project.id).some((item) => item.id === created.json().id)).toBe(true);
    const removed = await f.inject({
      method: "DELETE",
      url: `/api/projects/${project.id}/canvas/items/${created.json().id}`,
      headers: origin,
    });
    expect(removed.statusCode).toBe(200);
    expect(store.listCanvas(project.id).some((item) => item.id === created.json().id)).toBe(false);
  });

  it("moves the version on for a canvas change, so the page can reload", async () => {
    const { f, project } = await setup();
    const before = (await f.inject({ method: "GET", url: "/api/version" })).json().version;
    await f.inject({
      method: "POST",
      url: `/api/projects/${project.id}/canvas/items`,
      headers: origin,
      payload: { kind: "text", x: 0, y: 0, w: 100, h: 40, text: "Hi" },
    });
    const after = (await f.inject({ method: "GET", url: "/api/version" })).json().version;
    expect(after).toBeGreaterThan(before);
  });
});

describe("the change feed over HTTP", () => {
  it("reports a person's changes to an agent once, and not the agent's own", async () => {
    const { f, auth, project, store } = await setup();
    const task = store.createTask(project.id, { title: "Login page", status: "ready" });
    store.move(project.id, task.id, "inbox");
    const first = (await f.inject({ method: "GET", url: "/api/agent/changes", headers: auth })).json();
    expect(first.map((change: { kind: string }) => change.kind)).toEqual(["created", "moved"]);
    expect(first[1]).toMatchObject({ by: "a person", subject: "Login page", text: "Moved from Ready to To do" });
    expect((await f.inject({ method: "GET", url: "/api/agent/changes", headers: auth })).json()).toEqual([]);
  });

  it("shows a person's whiteboard change to an agent, and keeps the whiteboard history for the page", async () => {
    const { f, auth, project, store } = await setup();
    const item = store.createCanvasItem(project.id, { kind: "sticky", x: 0, y: 0, w: 200, h: 160, text: "Launch plan" });
    const changes = (await f.inject({ method: "GET", url: "/api/agent/changes", headers: auth })).json();
    expect(changes).toEqual([
      expect.objectContaining({ subject: "the whiteboard", by: "a person", text: 'Added a sticky note: "Launch plan"' }),
    ]);
    const history = (await f.inject({ method: "GET", url: `/api/projects/${project.id}/canvas/history` })).json();
    expect(history[0]).toMatchObject({ actor: "human", kind: "created" });
    expect(item.id).toBeTruthy();
  });

  it("records an agent's whiteboard note under the agent's name", async () => {
    const { f, auth, project, store } = await setup();
    await f.inject({
      method: "POST",
      url: `/api/agent/${project.id}/canvas/items`,
      headers: auth,
      payload: { kind: "text", x: 0, y: 0, w: 120, h: 40, text: "Milestone" },
    });
    expect(store.listCanvasHistory(project.id)[0]).toMatchObject({ actor: "agent:Claude Code", kind: "created" });
  });

  it("refuses the feed to a request with no credential", async () => {
    const { f } = await setup();
    expect((await f.inject({ method: "GET", url: "/api/agent/changes" })).statusCode).toBe(401);
  });
});

describe("MCP over HTTP", () => {
  it("connects an MCP client and runs the agent tools end to end", async () => {
    const { f, project, key, store } = await setup();
    const port = await listen(f);
    const client = new Client({ name: "test-client", version: "1" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/api/agent/${project.id}/mcp`), {
        requestInit: { headers: { authorization: `Bearer ${key.token}` } },
      }),
    );
    cleanups.push(() => client.close());

    const tools = (await client.listTools()).tools.map((tool) => tool.name);
    for (const name of [
      "list_projects",
      "get_board",
      "create_task",
      "update_task",
      "add_update",
      "move_task",
      "claim_task",
      "submit_for_review",
      "what_changed",
      "add_canvas_item",
    ]) {
      expect(tools).toContain(name);
    }

    const created = await client.callTool({ name: "create_task", arguments: { title: "From MCP", status: "ready" } });
    expect(JSON.stringify(created)).not.toContain('"isError":true');
    const task = store.list(project.id).find((item) => item.title === "From MCP")!;
    const claimed = await client.callTool({ name: "claim_task", arguments: { taskId: task.id } });
    expect(JSON.parse((claimed as { content: { text: string }[] }).content[0].text).status).toBe("in_progress");
    const submitted = await client.callTool({
      name: "submit_for_review",
      arguments: { taskId: task.id, evidence: { summary: "Done in MCP", tests: { status: "passed", details: "end to end" } } },
    });
    expect(JSON.stringify(submitted)).toContain("review");
    expect(
      store.getTask(project.id, task.id).events.some((event) => event.actor === "agent:Claude Code" && event.kind === "submitted"),
    ).toBe(true);
  });

  it("leaves a note, clears a block and deletes a card through the tools", async () => {
    const { f, project, key, store } = await setup();
    const port = await listen(f);
    const client = new Client({ name: "tools-client", version: "1" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/api/agent/${project.id}/mcp`), {
        requestInit: { headers: { authorization: `Bearer ${key.token}` } },
      }),
    );
    cleanups.push(() => client.close());
    const card = store.createTask(project.id, { title: "Stuck card", status: "ready" });
    store.setBlocker(project.id, card.id, "Waiting for a person");
    await client.callTool({ name: "add_note", arguments: { taskId: card.id, text: "Waiting on the reply" } });
    await client.callTool({ name: "unblock_task", arguments: { taskId: card.id } });
    expect(store.getTask(project.id, card.id).events.some((event) => event.kind === "note" && event.actor === "agent:Claude Code")).toBe(
      true,
    );
    expect(store.getTask(project.id, card.id).blocker).toBeUndefined();
    await client.callTool({ name: "delete_task", arguments: { taskId: card.id } });
    expect(store.tasks.some((item) => item.id === card.id)).toBe(false);
  });

  it("tells the agent about a person's move at its next call", async () => {
    const { f, project, key, store } = await setup();
    const port = await listen(f);
    const client = new Client({ name: "test-client", version: "1" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/api/agent/${project.id}/mcp`), {
        requestInit: { headers: { authorization: `Bearer ${key.token}` } },
      }),
    );
    cleanups.push(() => client.close());
    const task = store.createTask(project.id, { title: "Shared card", status: "ready" });
    store.move(project.id, task.id, "inbox");
    const board = (await client.callTool({ name: "get_board", arguments: {} })) as { content: { text: string }[] };
    expect(board.content.at(-1)?.text).toContain("Changed on the board since your last call");
    expect(board.content.at(-1)?.text).toContain('"Shared card" in');
    expect(board.content.at(-1)?.text).toContain("Moved from Ready to To do");
    const quiet = (await client.callTool({ name: "what_changed", arguments: {} })) as { content: { text: string }[] };
    expect(quiet.content[0].text).toBe("Nothing has changed on the board since your last call.");
  });

  it("returns a refusal as readable text the agent can act on, not a protocol failure", async () => {
    const { f, project, key, store } = await setup();
    const port = await listen(f);
    const client = new Client({ name: "test-client", version: "1" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/api/agent/${project.id}/mcp`), {
        requestInit: { headers: { authorization: `Bearer ${key.token}` } },
      }),
    );
    cleanups.push(() => client.close());
    const task = store.createTask(project.id, { title: "Keep", status: "ready" });
    const result = (await client.callTool({ name: "move_task", arguments: { taskId: task.id, status: "inbox" } })) as {
      isError?: boolean;
      content: { text: string }[];
    };
    expect(result.isError).toBeFalsy();
    const refused = (await client.callTool({ name: "update_task", arguments: { taskId: task.id, title: "" } })) as {
      isError?: boolean;
      content: { text: string }[];
    };
    expect(refused.isError).toBe(true);
    expect(refused.content[0].text).toBe("Task title is required");
  });

  it("asks for a project when the connection names none", async () => {
    const { f, key } = await setup();
    const port = await listen(f);
    const client = new Client({ name: "test-client", version: "1" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/api/agent/mcp`), {
        requestInit: { headers: { authorization: `Bearer ${key.token}` } },
      }),
    );
    cleanups.push(() => client.close());
    const result = (await client.callTool({ name: "get_board", arguments: {} })) as { isError?: boolean; content: { text: string }[] };
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Pass projectId");
    const projects = (await client.callTool({ name: "list_projects", arguments: {} })) as { content: { text: string }[] };
    expect(projects.content[0].text).toContain("Taskazi");
  });
});

describe("serving the built web app", () => {
  function webFolder() {
    const folder = mkdtempSync(join(tmpdir(), "taskazi-web-"));
    cleanups.push(() => rmSync(folder, { recursive: true, force: true }));
    mkdirSync(join(folder, "assets"));
    writeFileSync(join(folder, "index.html"), "<!doctype html><title>Taskazi</title>");
    writeFileSync(join(folder, "assets", "app.js"), "console.log(1)");
    return folder;
  }

  it("serves the page, its assets, and falls back to the page for unknown paths", async () => {
    const store = new Board(":memory:");
    const f = app(store, { webDir: webFolder() });
    cleanups.push(async () => {
      await f.close();
      store.db.close();
    });
    const home = await f.inject({ method: "GET", url: "/" });
    expect(home.statusCode).toBe(200);
    expect(home.headers["content-type"]).toContain("text/html");
    expect(home.body).toContain("Taskazi");
    expect((await f.inject({ method: "GET", url: "/assets/app.js" })).headers["content-type"]).toContain("javascript");
    expect((await f.inject({ method: "GET", url: "/projects/whatever" })).body).toContain("Taskazi");
  });

  it("does not serve files outside the web folder, and keeps API misses as 404", async () => {
    const store = new Board(":memory:");
    const f = app(store, { webDir: webFolder() });
    cleanups.push(async () => {
      await f.close();
      store.db.close();
    });
    expect((await f.inject({ method: "GET", url: "/%2e%2e/%2e%2e/etc/passwd" })).body).not.toContain("root:");
    const apiMiss = await f.inject({ method: "GET", url: "/api/nothing-here" });
    expect(apiMiss.statusCode).toBe(404);
    expect(apiMiss.json()).toEqual({ error: "Not found" });
  });
});
