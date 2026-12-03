import { describe, expect, it, vi } from "vitest";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerAgentTools, type AgentCall } from "../src/agent-tools.js";

type Handler = (args: Record<string, unknown>) => Promise<{ content: { type: "text"; text: string }[]; isError?: boolean }>;

function register(call: AgentCall, defaultProject = "p1") {
  const handlers = new Map<string, Handler>();
  const server = {
    registerTool(name: string, _options: unknown, handler: Handler) {
      handlers.set(name, handler);
    },
  } as unknown as McpServer;
  registerAgentTools(server, { call, defaultProject });
  return handlers;
}

describe("agent tools", () => {
  it("registers the full tool set and routes all normal actions through the agent API", async () => {
    const calls: { method: string; path: string; body: unknown }[] = [];
    const call = vi.fn(async (method: string, path: string, body?: unknown) => {
      calls.push({ method, path, body });
      if (method === "GET" && path.endsWith("/canvas")) return [];
      if (method === "GET" && path === "/api/agent/changes") return [];
      return { ok: true };
    });
    const tools = register(call);
    const actions: [string, Record<string, unknown>][] = [
      ["what_changed", {}],
      ["list_projects", {}],
      ["create_project", { name: "Pilot" }],
      ["get_board", {}],
      ["get_task", { taskId: "t/1" }],
      ["list_tasks", {}],
      ["create_task", { title: "Prepare release", status: "ready" }],
      ["update_task", { taskId: "t/1", title: "Rename" }],
      ["move_task", { taskId: "t/1", status: "review" }],
      ["claim_task", { taskId: "t/1" }],
      ["release_task", { taskId: "t/1" }],
      ["add_update", { taskId: "t/1", text: "Progress" }],
      ["add_note", { taskId: "t/1", text: "Comment" }],
      ["report_blocker", { taskId: "t/1", reason: "Waiting" }],
      ["unblock_task", { taskId: "t/1" }],
      ["submit_for_review", { taskId: "t/1", evidence: { summary: "Ready" } }],
      ["complete_task", { taskId: "t/1", summary: "Done" }],
      ["delete_task", { taskId: "t/1" }],
      ["send_back_task", { taskId: "t/1", note: "Please revise" }],
      ["reorder_column", { status: "ready", taskIds: ["t/1"] }],
      ["list_canvas", {}],
      ["add_canvas_item", { kind: "sticky", text: "Plan", x: 10, y: 20 }],
      ["update_canvas_item", { itemId: "c/1", text: "Updated" }],
    ];

    expect(tools.size).toBe(actions.length);
    for (const [name, args] of actions) {
      const result = await tools.get(name)!(args);
      expect(result.isError).not.toBe(true);
      expect(result.content[0].text).toBeTruthy();
    }
    expect(calls).toContainEqual({ method: "GET", path: "/api/agent/p1/tasks/t%2F1", body: undefined });
    expect(calls).toContainEqual({ method: "POST", path: "/api/agent/p1/tasks", body: { title: "Prepare release", status: "ready" } });
    expect(calls).toContainEqual({ method: "PATCH", path: "/api/agent/p1/canvas/items/c%2F1", body: { text: "Updated" } });
  });

  it("uses the explicit project, adds other people's changes, and formats an empty feed", async () => {
    const call = vi.fn(async (_method: string, path: string) => {
      if (path === "/api/agent/changes") {
        return [{ by: "human", project: "Pilot", subject: "Prepare release", kind: "moved", text: "To do → Ready" }];
      }
      return { id: "t1" };
    });
    const tools = register(call);
    const result = await tools.get("get_board")!({ projectId: "pilot/1" });
    expect(call).toHaveBeenCalledWith("GET", "/api/agent/pilot%2F1/board");
    expect(result.content[1].text).toContain("Changed on the board since your last call");
    expect(result.content[1].text).toContain('human, moved, "Prepare release" in Pilot');

    const unchanged = register(vi.fn(async (_method: string, path: string) => (path.endsWith("/changes") ? [] : [])));
    expect((await unchanged.get("what_changed")!({})).content[0].text).toContain("Nothing has changed");
  });

  it("reports missing project and API failures as tool errors instead of throwing", async () => {
    const noDefault = register(
      vi.fn(async () => []),
      "",
    );
    const missing = await noDefault.get("get_board")!({});
    expect(missing.isError).toBe(true);
    expect(missing.content[0].text).toContain("Pass projectId");

    const failedCall = register(
      vi.fn(async (_method: string, path: string) => {
        if (path.endsWith("/changes")) return [];
        throw new Error("The task is missing");
      }),
    );
    const refusal = await failedCall.get("get_task")!({ taskId: "t1" });
    expect(refusal.isError).toBe(true);
    expect(refusal.content[0].text).toBe("The task is missing");

    const nonError = register(vi.fn(async () => Promise.reject("offline")));
    expect((await nonError.get("list_projects")!({})).content[0].text).toBe("Taskazi request failed");
  });

  it("chooses default canvas positions from the existing board and respects explicit coordinates", async () => {
    let canvas: { x: number; y: number; w: number }[] = [];
    const call = vi.fn(async (_method: string, path: string, body?: unknown) => {
      if (path === "/api/agent/changes") return [];
      if (path.endsWith("/canvas") && !path.endsWith("/items")) return canvas;
      if (path.endsWith("/canvas/items")) {
        canvas = [
          { x: 80, y: 25, w: 200 },
          { x: 400, y: 10, w: 60 },
        ];
        return body;
      }
      return {};
    });
    const tools = register(call);
    await tools.get("add_canvas_item")!({ kind: "shape", shape: "rect" });
    expect(call).toHaveBeenCalledWith("POST", "/api/agent/p1/canvas/items", { kind: "shape", shape: "rect", x: 80, y: 80, w: 160, h: 120 });
    await tools.get("add_canvas_item")!({ kind: "task", taskId: "t1", x: 5, y: 6, w: 90 });
    expect(call).toHaveBeenCalledWith("POST", "/api/agent/p1/canvas/items", { kind: "task", taskId: "t1", x: 5, y: 6, w: 90, h: 80 });
    await tools.get("add_canvas_item")!({ kind: "text" });
    expect(call).toHaveBeenCalledWith("POST", "/api/agent/p1/canvas/items", { kind: "text", x: 500, y: 10, w: 240, h: 60 });
  });
});
