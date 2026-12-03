import type { FastifyReply } from "fastify";
import { NotFoundError } from "../../../../packages/domain/src/errors.js";

export function failure(error: unknown, reply: FastifyReply) {
  const status = typeof (error as { statusCode?: unknown }).statusCode === "number" ? (error as { statusCode: number }).statusCode : 0;
  const message = error instanceof Error ? error.message : "Request failed";
  if (status >= 400 && status < 500) return reply.code(status).send({ error: status === 413 ? "Request body is too large" : message });

  if (error instanceof TypeError || /SQLite|bound to|Cannot read|is not a function/.test(message)) {
    console.error("Taskazi server error:", error);
    return reply.code(500).send({ error: "Something went wrong on the server. Nothing was changed." });
  }
  return reply.code(error instanceof NotFoundError ? 404 : 400).send({ error: message });
}
