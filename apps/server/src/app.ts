import Fastify from "fastify";
import { Board } from "../../../packages/domain/src/board.js";
import { readVersion } from "../../../packages/domain/src/persistence.js";
import { requestLimiter } from "./limits.js";
import { AGENT_REQUESTS_PER_MINUTE, BODY_LIMIT, CONTENT_SECURITY_POLICY, DEV_HOST, DEV_ORIGIN, LOCAL_HOST } from "./http/config.js";
import { agentPrincipalFor, isAgentRequest } from "./http/auth.js";
import { failure } from "./http/errors.js";
import { registerBoardRoutes } from "./http/routes-board.js";
import { registerAgentRoutes } from "./http/routes-agent.js";
import { registerMcpRoutes } from "./http/routes-mcp.js";
import { registerWebRoutes } from "./http/web.js";

export function app(store: Board, options: { webDir?: string; agentRequestsPerMinute?: number; sourceUrl?: string } = {}) {
  const f = Fastify({ logger: false, bodyLimit: BODY_LIMIT });
  const limiter = requestLimiter(options.agentRequestsPerMinute ?? AGENT_REQUESTS_PER_MINUTE);
  f.decorateRequest("agent", null);
  f.removeContentTypeParser("application/json");
  f.addContentTypeParser("application/json", { parseAs: "string" }, (_request, body, done) => {
    if (!body) return done(null, {});
    try {
      done(null, JSON.parse(body as string));
    } catch (error) {
      done(error as Error, undefined);
    }
  });

  f.addHook("onRequest", async (request, reply) => {
    if (!LOCAL_HOST.test(request.headers.host ?? "")) return reply.code(403).send({ error: "Only local requests are accepted" });

    if (isAgentRequest(request)) {
      const project = String((request.params as { p?: string } | undefined)?.p ?? "");
      const principal = agentPrincipalFor(store, project, request.headers.authorization ?? "");
      if (!principal) return reply.code(401).send({ error: "Invalid project agent credential" });

      const wait = limiter.take(principal.keyId ?? `environment:${project}`);
      if (wait !== null)
        return reply
          .code(429)
          .header("retry-after", String(wait))
          .send({ error: "This agent is sending requests too quickly. Wait a minute, then try again." });
      request.agent = principal;
      return;
    }

    if (request.method === "GET") return;
    const origin = request.headers.origin;
    const host = request.headers.host;
    const fromDevServer = origin === DEV_ORIGIN && host === DEV_HOST;
    if (!origin || (!fromDevServer && origin !== `http://${host}`))
      return reply.code(403).send({ error: "Same-origin Origin header required" });
  });

  f.addHook("onSend", async (request, reply, payload) => {
    reply.header("content-security-policy", CONTENT_SECURITY_POLICY);
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "no-referrer");
    if (!request.url.startsWith("/api/")) return payload;

    if (request.method !== "GET") reply.header("x-taskazi-version", String(readVersion(store.db)));
    reply.header("cache-control", "no-store");
  });

  f.addContentTypeParser(["application/vnd.sqlite3", "application/octet-stream"], { parseAs: "buffer" }, (_request, body, done) =>
    done(null, body),
  );

  f.setErrorHandler((error, _request, reply) => failure(error, reply));

  registerBoardRoutes(f, store, options.sourceUrl);
  registerAgentRoutes(f, store);
  registerMcpRoutes(f);
  if (options.webDir) registerWebRoutes(f, options.webDir);

  return f;
}
