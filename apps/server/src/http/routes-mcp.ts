import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { AGENT_INSTRUCTIONS, registerAgentTools } from "../agent-tools.js";

export function registerMcpRoutes(f: FastifyInstance) {
  const mcp = async (request: FastifyRequest, reply: FastifyReply) => {
    const project = (request.params as { p?: string }).p;
    const authorization = request.headers.authorization ?? "";
    const call = async (method: string, path: string, body?: unknown) => {
      const response = await f.inject({
        method: method as "GET" | "POST" | "PATCH",
        url: path,
        headers: { host: "127.0.0.1", authorization, "content-type": "application/json" },
        payload: body === undefined ? undefined : JSON.stringify(body),
      });
      const parsed = response.body ? (JSON.parse(response.body) as unknown) : { ok: true };
      if (response.statusCode >= 400) throw Error((parsed as { error?: string }).error ?? `Taskazi API ${response.statusCode}`);
      return parsed;
    };
    const server = new McpServer({ name: "taskazi", version: "0.2.0" }, { instructions: AGENT_INSTRUCTIONS });
    registerAgentTools(server, { call, defaultProject: project });
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    reply.hijack();
    reply.raw.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(request.raw, reply.raw, request.body);
  };
  f.route({ method: ["GET", "POST", "DELETE"], url: "/api/agent/mcp", handler: mcp });
  f.route({ method: ["GET", "POST", "DELETE"], url: "/api/agent/:p/mcp", handler: mcp });
}
