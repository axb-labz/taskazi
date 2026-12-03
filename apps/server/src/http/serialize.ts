import type { FastifyRequest } from "fastify";

export type Body = Record<string, unknown>;

export function bodyOf(request: FastifyRequest): Body {
  const body = request.body;
  if (body === undefined || body === null) return {};
  if (typeof body !== "object" || Array.isArray(body)) throw Error("Request body must be a JSON object");
  return body as Body;
}

export function paramsOf<T extends Record<string, string>>(request: { params: unknown }): T {
  return request.params as T;
}
