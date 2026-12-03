import { describe, expect, it } from "vitest";
import { PROJECT_BRIEF, agentUrl, claudeCodeCommand, codexCommands, genericMcpJson } from "./connect";

const url = "http://127.0.0.1:4179/api/agent/mcp";
const token = "tzk_test_token";

describe("agent connection text", () => {
  it("points the agent at the workspace MCP endpoint on the board's own address", () => {
    expect(agentUrl("http://127.0.0.1:4179")).toBe(url);
    expect(agentUrl("http://localhost:5173/")).toBe("http://localhost:5173/api/agent/mcp");
  });

  it("gives Claude Code a command that adds the server with the key in its header", () => {
    expect(claudeCodeCommand(url, token)).toBe(`claude mcp add --transport http taskazi ${url} --header "Authorization: Bearer ${token}"`);
  });

  it("gives Codex a key in an environment variable, not in a config file", () => {
    const commands = codexCommands(url, token);
    expect(commands).toContain(`export TASKAZI_KEY="${token}"`);
    expect(commands).toContain(`codex mcp add taskazi --url ${url} --bearer-token-env-var TASKAZI_KEY`);
  });

  it("gives other MCP clients valid JSON with the same server", () => {
    const parsed = JSON.parse(genericMcpJson(url, token));
    expect(parsed.mcpServers.taskazi).toEqual({ type: "http", url, headers: { Authorization: `Bearer ${token}` } });
  });

  it("writes the project brief without any key in it, so it can be pasted into a repository", () => {
    expect(PROJECT_BRIEF).not.toContain("tzk_");
    for (const tool of ["list_projects", "create_task", "claim_task", "add_update", "report_blocker", "submit_for_review"]) {
      expect(PROJECT_BRIEF).toContain(tool);
    }
    expect(PROJECT_BRIEF).toContain("complete_task");
    expect(PROJECT_BRIEF).toContain("Delete a card only when the person asks you to");
  });
});
