import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { AGENT_INSTRUCTIONS, registerAgentTools } from "./agent-tools.js";
import { agentClient } from "./agent-client.js";

const project = process.env.TASKAZI_AGENT_PROJECT;
const token = project ? process.env[`TASKAZI_AGENT_${project.toUpperCase()}_TOKEN`] : undefined;
const credential = process.env.TASKAZI_AGENT_TOKEN ?? token;
const base = process.env.TASKAZI_URL ?? "http://127.0.0.1:4179";

if (!credential)
  throw Error(
    "Set TASKAZI_AGENT_TOKEN (from Settings → Agents), or TASKAZI_AGENT_PROJECT with its TASKAZI_AGENT_<PROJECT_ID_UPPERCASE>_TOKEN",
  );

const server = new McpServer({ name: "taskazi", version: "0.2.0" }, { instructions: AGENT_INSTRUCTIONS });
registerAgentTools(server, { call: agentClient({ base, credential }), defaultProject: project });
await server.connect(new StdioServerTransport());
