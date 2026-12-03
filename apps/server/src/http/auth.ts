import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { Board } from "../../../../packages/domain/src/board.js";
import type { AgentPrincipal } from "../../../../packages/domain/src/types.js";

declare module "fastify" {
  interface FastifyRequest {
    agent: AgentPrincipal | null;
  }
}

export function isAgentRequest(request: FastifyRequest): boolean {
  const raw = request.url.split("?")[0];
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return true;
  }
  const matched = request.routeOptions?.url ?? "";
  return [raw, decoded, matched].some((path) => path.startsWith("/api/agent/"));
}

function sameDigest(given: string, expected: string): boolean {
  const left = createHash("sha256").update(given).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function agentPrincipalFor(store: Board, project: string, authorization: string): AgentPrincipal | undefined {
  const match = /^Bearer (\S+)$/.exec(authorization);
  if (!match) return undefined;
  const expected = project ? process.env[`TASKAZI_AGENT_${project.toUpperCase()}_TOKEN`] : undefined;
  if (expected && sameDigest(match[1], expected)) return { actor: "agent" };
  return store.agentForToken(match[1]);
}

export function actorOf(request: FastifyRequest): string {
  return principalOf(request).actor;
}

export function principalOf(request: FastifyRequest): AgentPrincipal {
  if (!request.agent) throw Error("Agent credential missing");
  return request.agent;
}
