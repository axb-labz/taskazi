import type { FastifyInstance } from "fastify";
import type { Board, Status } from "../../../../packages/domain/src/board.js";
import { LIMITS, requireText } from "../../../../packages/domain/src/input.js";
import { actorOf, principalOf } from "./auth.js";
import { bodyOf, paramsOf } from "./serialize.js";
import { registerCanvasWrites } from "./routes-canvas.js";
import { registerCardWrites } from "./routes-cards.js";

export function registerAgentRoutes(f: FastifyInstance, store: Board) {
  const params = (request: { params: unknown }) => paramsOf<{ p: string; t: string; id: string }>(request);

  f.get("/api/agent/projects", async () => store.projects);
  f.post("/api/agent/projects", async (request) => {
    const body = bodyOf(request);
    if (typeof body.name !== "string") throw Error("Project name is required");
    return store.createProject(body.name, body.description);
  });

  f.get("/api/agent/changes", async (request) => store.agentChanges(principalOf(request)));
  f.get("/api/agent/:p/board", async (request) => store.list(params(request).p));
  f.get("/api/agent/:p/tasks", async (request) => store.listReady(params(request).p));
  f.get("/api/agent/:p/tasks/:t", async (request) => store.getTask(params(request).p, params(request).t));
  f.patch("/api/agent/:p/tasks/:t", async (request) =>
    store.edit(params(request).p, params(request).t, bodyOf(request) as never, actorOf(request)),
  );
  f.post("/api/agent/:p/tasks/:t/move", async (request) =>
    store.move(params(request).p, params(request).t, bodyOf(request).status as Status, actorOf(request)),
  );
  f.post("/api/agent/:p/tasks/:t/claim", async (request) => store.claim(params(request).p, params(request).t, actorOf(request)));
  f.post("/api/agent/:p/tasks/:t/update", async (request) =>
    store.update(params(request).p, params(request).t, requireText(bodyOf(request).text, "Update", LIMITS.note), actorOf(request)),
  );
  f.post("/api/agent/:p/tasks/:t/block", async (request) =>
    store.block(params(request).p, params(request).t, bodyOf(request).reason as string, actorOf(request)),
  );
  f.post("/api/agent/:p/tasks/:t/complete", async (request) => {
    const body = bodyOf(request);
    const note = typeof body.summary === "string" && body.summary.trim() ? requireText(body.summary, "Summary", LIMITS.note) : "";
    return store.markDone(params(request).p, params(request).t, actorOf(request), note ? `Marked done. ${note}` : "Marked done");
  });
  f.post("/api/agent/:p/tasks/:t/note", async (request) =>
    store.addNote(params(request).p, params(request).t, bodyOf(request).text as string, actorOf(request)),
  );
  f.post("/api/agent/:p/tasks/:t/submit", async (request) =>
    store.submit(params(request).p, params(request).t, bodyOf(request).evidence, actorOf(request)),
  );
  f.get("/api/agent/:p/canvas", async (request) => store.listCanvas(params(request).p));
  registerCardWrites(f, "/api/agent/:p", store, actorOf);
  registerCanvasWrites(f, "/api/agent/:p", store, actorOf);
}
