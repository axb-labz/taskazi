import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import type { FastifyInstance } from "fastify";
import { MIME } from "./config.js";

export function registerWebRoutes(f: FastifyInstance, webDir: string) {
  const root = resolve(webDir);

  f.get("/*", async (request, reply) => {
    if (request.url.startsWith("/api/")) return reply.code(404).send({ error: "Not found" });
    let decoded: string;
    try {
      decoded = decodeURIComponent((request.params as { "*": string })["*"]);
    } catch {
      return reply.code(400).send({ error: "Bad path" });
    }
    const requested = resolve(root, decoded);
    const inside = requested === root || requested.startsWith(root + sep);
    const file = inside && existsSync(requested) && statSync(requested).isFile() ? requested : join(root, "index.html");
    return reply.type(MIME[extname(file)] ?? "application/octet-stream").send(readFileSync(file));
  });
}
