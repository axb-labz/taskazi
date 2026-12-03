import type { FastifyInstance } from "fastify";
import { readVersion } from "../../../../packages/domain/src/persistence.js";
import { Board, type Status } from "../../../../packages/domain/src/board.js";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { IMPORT_LIMIT, PACKAGE, sourceLink } from "./config.js";
import { registerCanvasWrites } from "./routes-canvas.js";
import { registerCardWrites } from "./routes-cards.js";
import { bodyOf, paramsOf } from "./serialize.js";

export function registerBoardRoutes(f: FastifyInstance, store: Board, sourceUrl: string | undefined) {
  const source = sourceLink(sourceUrl);

  f.get("/api/projects", async () => store.projects);
  f.post("/api/projects", async (request) => {
    const body = bodyOf(request);
    if (typeof body.name !== "string") throw Error("Project name is required");
    return store.createProject(body.name, body.description);
  });
  f.patch("/api/projects/:p", async (request) => store.editProject(paramsOf<{ p: string }>(request).p, bodyOf(request)));
  f.delete("/api/projects/:p", async (request) => store.deleteProject(paramsOf<{ p: string }>(request).p));

  f.post("/api/import", { bodyLimit: IMPORT_LIMIT }, async (request) => {
    const body = request.body;
    if (!Buffer.isBuffer(body) || body.length === 0) throw Error("Choose a Taskazi backup file to import");
    const folder = mkdtempSync(join(tmpdir(), "taskazi-upload-"));
    try {
      const file = join(folder, "backup.sqlite");
      writeFileSync(file, body);
      return store.importBackup(file);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
  f.post("/api/export", async (_request, reply) =>
    reply
      .type("application/vnd.sqlite3")
      .header("content-disposition", 'attachment; filename="taskazi-backup.sqlite"')
      .send(store.exportDatabase()),
  );

  f.get("/api/projects/:p/tasks", async (request) => store.list(paramsOf<{ p: string }>(request).p));
  f.get("/api/projects/:p/search", async (request) => store.search(paramsOf<{ p: string }>(request).p, request.query as never));
  f.patch("/api/projects/:p/tasks/:t", async (request) => {
    const { p, t } = paramsOf<{ p: string; t: string }>(request);
    const body = bodyOf(request);

    if ("status" in body) {
      if (Object.keys(body).length > 1) throw Error("Send a status change on its own, without other fields");
      return store.move(p, t, body.status as Status);
    }
    return store.edit(p, t, body as never);
  });

  registerCardWrites(f, "/api/projects/:p", store, () => undefined);
  f.post("/api/projects/:p/tasks/:t/blocker", async (request) => {
    const { p, t } = paramsOf<{ p: string; t: string }>(request);
    return store.setBlocker(p, t, bodyOf(request).reason as string);
  });
  f.post("/api/projects/:p/tasks/:t/notes", async (request) => {
    const { p, t } = paramsOf<{ p: string; t: string }>(request);
    return store.addNote(p, t, bodyOf(request).text as string);
  });
  f.post("/api/projects/:p/tasks/:t/done", async (request) => {
    const { p, t } = paramsOf<{ p: string; t: string }>(request);
    return store.markDone(p, t);
  });

  f.get("/api/projects/:p/canvas", async (request) => store.listCanvas(paramsOf<{ p: string }>(request).p));
  registerCanvasWrites(f, "/api/projects/:p", store, () => undefined);
  f.get("/api/projects/:p/canvas/history", async (request) => store.listCanvasHistory(paramsOf<{ p: string }>(request).p));
  f.delete("/api/projects/:p/canvas/items/:id", async (request) => {
    const { p, id } = paramsOf<{ p: string; id: string }>(request);
    return store.deleteCanvasItem(p, id);
  });

  f.get("/api/agent-keys", async () => store.listAgentKeys());
  f.post("/api/agent-keys", async (request) => store.createAgentKey(bodyOf(request).name));
  f.delete("/api/agent-keys/:id", async (request) => store.revokeAgentKey(paramsOf<{ id: string }>(request).id));
  f.delete("/api/agent-keys/:id/remove", async (request) => store.removeAgentKey(paramsOf<{ id: string }>(request).id));

  f.get("/api/about", async () => ({ name: "Taskazi", version: PACKAGE.version, license: PACKAGE.license, source }));

  f.get("/api/version", async () => ({ version: readVersion(store.db) }));
}
