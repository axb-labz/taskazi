import { afterEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";

describe("stdio MCP blocker lifecycle", () => {
  afterEach(() => {
    for (const key of Object.keys(process.env)) if (key.startsWith("TASKAZI_AGENT_P_")) delete process.env[key];
  });

  it("reports a blocker, releases the card, and lets a person clear the block", async () => {
    const store = new Board(":memory:");
    const project = store.projects[0];
    const task = store.createTask(project.id, { title: "Blocked work", status: "ready" });
    const api = app(store);
    await api.listen({ host: "127.0.0.1", port: 0 });
    const address = api.server.address();
    if (!address || typeof address === "string") throw Error("No server address");
    const tokenKey = `TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`;
    process.env[tokenKey] = "blocker-test-token";
    const env = Object.fromEntries(
      Object.entries({
        ...process.env,
        TASKAZI_AGENT_PROJECT: project.id,
        [tokenKey]: "blocker-test-token",
        TASKAZI_URL: `http://127.0.0.1:${address.port}`,
      }).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
    const transport = new StdioClientTransport({ command: process.execPath, args: ["--import", "tsx", "apps/server/src/mcp.ts"], env });
    const client = new Client({ name: "blocker-test", version: "1" });
    try {
      await client.connect(transport);
      const call = async (name: string, args: Record<string, unknown>) => client.callTool({ name, arguments: args });
      await call("claim_task", { taskId: task.id });
      const blocked = await call("report_blocker", { taskId: task.id, reason: "Waiting for owner input" });
      expect(JSON.stringify(blocked)).toContain("block");
      expect(store.getTask(project.id, task.id).status).toBe("inbox");
      expect(store.getTask(project.id, task.id).blocker).toBe("Waiting for owner input");
      expect(
        store
          .getTask(project.id, task.id)
          .events.map((a) => a.text)
          .join(" "),
      ).toContain("Waiting for owner input");
      store.clearBlock(project.id, task.id);
      await call("claim_task", { taskId: task.id });
      expect(store.getTask(project.id, task.id).status).toBe("in_progress");
      expect(store.getTask(project.id, task.id).events.filter((event) => event.kind === "claimed")).toHaveLength(2);
    } finally {
      await client.close();
      await api.close();
      store.db.close();
    }
  });
});
