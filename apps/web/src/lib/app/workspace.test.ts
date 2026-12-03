import { afterEach, describe, expect, it, vi } from "vitest";
import { get } from "svelte/store";
import { NETWORK_MESSAGE } from "../api/client";
import { createWorkspace } from "./workspace";

afterEach(() => vi.unstubAllGlobals());

const project = { id: "p1", name: "Launch", description: "" };
const card = {
  id: "t1",
  projectId: "p1",
  title: "Write",
  brief: "",
  status: "ready",
  priority: "normal",
  labels: [],
  checklist: [],
  events: [],
  position: 0,
};

function fakeBoard(options: { writeVersion?: (version: number) => number } = {}) {
  const state = { version: 1, tasks: [card] };
  const reads: string[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (method === "GET") {
      if (url !== "/api/version") reads.push(url);
      if (url === "/api/version") return Response.json({ version: state.version });
      if (url === "/api/projects") return Response.json([project]);
      if (url === "/api/projects/p1/tasks") return Response.json(state.tasks);
      if (url === "/api/projects/p1/canvas") return Response.json([]);
      return Response.json({ error: "Not found" }, { status: 404 });
    }
    const body = JSON.parse(String(init?.body ?? "{}"));
    state.version = (options.writeVersion ?? ((v: number) => v + 1))(state.version);
    const updated = { ...card, ...body };
    state.tasks = [updated];
    return new Response(JSON.stringify(updated), { status: 200, headers: { "x-taskazi-version": String(state.version) } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, reads, state };
}

describe("workspace", () => {
  it("applies a card's answer in place when that change was the only one, without reading the cards again", async () => {
    fakeBoard();
    const ws = createWorkspace({ isBusy: () => false });
    await ws.load();
    expect(get(ws.tasks)[0].priority).toBe("normal");
    const readsBefore = vi.mocked(fetch).mock.calls.length;
    expect(await ws.write("/api/projects/p1/tasks/t1", "PATCH", { priority: "high" })).toBe(true);
    expect(get(ws.tasks)[0]).toMatchObject({ id: "t1", priority: "high" });
    const later = vi
      .mocked(fetch)
      .mock.calls.slice(readsBefore)
      .map(([url, init]) => `${init?.method ?? "GET"} ${url}`);
    expect(later).toEqual(["PATCH /api/projects/p1/tasks/t1"]);
  });

  it("reads the cards again when another change landed in between, since the answer alone is not the whole board", async () => {
    const { reads } = fakeBoard({ writeVersion: (version) => version + 2 });
    const ws = createWorkspace({ isBusy: () => false });
    await ws.load();
    reads.length = 0;
    await ws.write("/api/projects/p1/tasks/t1", "PATCH", { priority: "high" });
    expect(reads).toEqual(["/api/projects/p1/tasks"]);
  });

  it("reads the cards again after a card is deleted, since its whiteboard items go with it", async () => {
    const { reads } = fakeBoard();
    const ws = createWorkspace({ isBusy: () => false });
    await ws.load();
    reads.length = 0;
    await ws.write("/api/projects/p1/tasks/t1", "DELETE");
    expect(reads).toEqual(["/api/projects", "/api/projects/p1/tasks", "/api/projects/p1/canvas"]);
  });

  it("reports a change that never reaches the server, and changes nothing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const ws = createWorkspace({ isBusy: () => false });
    expect(await ws.write("/api/projects/p1/tasks/t1", "PATCH", { priority: "high" })).toBe(false);
    expect(get(ws.error)).toBe(NETWORK_MESSAGE);
  });
});
