import { describe, it, expect } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";
describe("stdio MCP agent contract", () => {
  it("exposes the card tools against a project-scoped API", async () => {
    const store = new Board(":memory:"),
      project = store.projects[0];
    const api = app(store);
    await api.listen({ host: "127.0.0.1", port: 0 });
    const address = api.server.address();
    if (!address || typeof address === "string") throw Error("No server address");
    const tokenKey = `TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`;
    const priorToken = process.env[tokenKey];
    process.env[tokenKey] = "test-only-token";
    const env = Object.fromEntries(
      Object.entries({
        ...process.env,
        TASKAZI_AGENT_PROJECT: project.id,
        [tokenKey]: "test-only-token",
        TASKAZI_URL: `http://127.0.0.1:${address.port}`,
      }).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );
    const transport = new StdioClientTransport({ command: process.execPath, args: ["--import", "tsx", "apps/server/src/mcp.ts"], env });
    const client = new Client({ name: "test-client", version: "1" });
    try {
      await client.connect(transport);
      const tools = await client.listTools();
      expect(tools.tools.map((t) => t.name)).not.toContain("propose_plan");
      const created = await client.callTool({ name: "create_task", arguments: { title: "Agent card" } });
      expect(JSON.stringify(created)).toContain("Agent card");
      const card = store.list(project.id).find((t) => t.title === "Agent card")!;
      expect(card.status).toBe("inbox");
      await client.callTool({ name: "claim_task", arguments: { taskId: card.id } });
      expect(store.getTask(project.id, card.id).status).toBe("in_progress");
      await client.callTool({ name: "add_update", arguments: { taskId: card.id, text: "Implementation progress" } });
      const submitted = await client.callTool({
        name: "submit_for_review",
        arguments: { taskId: card.id, evidence: { summary: "Finished", tests: { status: "passed", details: "MCP integration" } } },
      });
      expect(JSON.stringify(submitted)).toContain("review");
      expect(store.getTask(project.id, card.id).status).toBe("review");
    } finally {
      await client.close();
      await api.close();
      store.db.close();
      if (priorToken === undefined) delete process.env[tokenKey];
      else process.env[tokenKey] = priorToken;
    }
  });
});
