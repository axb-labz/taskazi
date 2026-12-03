import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";

describe("stdio MCP with a workspace key", () => {
  it("creates a task on the shared board, attributed to the key's name", async () => {
    const store = new Board(":memory:");
    const project = store.createProject("Shared");
    const key = store.createAgentKey("Codex");
    const api = app(store);
    await api.listen({ host: "127.0.0.1", port: 0 });
    const address = api.server.address();
    if (!address || typeof address === "string") throw Error("No server address");
    const env = Object.fromEntries(
      Object.entries({
        ...process.env,
        TASKAZI_AGENT_TOKEN: key.token,
        TASKAZI_AGENT_PROJECT: project.id,
        TASKAZI_URL: `http://127.0.0.1:${address.port}`,
      }).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );

    delete env[`TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`];
    const transport = new StdioClientTransport({ command: process.execPath, args: ["--import", "tsx", "apps/server/src/mcp.ts"], env });
    const client = new Client({ name: "test-client", version: "1" });
    try {
      await client.connect(transport);
      const created = await client.callTool({ name: "create_task", arguments: { title: "Stdio card" } });
      expect(JSON.stringify(created)).not.toContain('"isError":true');
      const task = store.list(project.id).find((item) => item.title === "Stdio card")!;
      expect(task.status).toBe("inbox");
      expect(task.events[0].actor).toBe("agent:Codex");
    } finally {
      await client.close();
      await api.close();
      store.db.close();
    }
  });
});
