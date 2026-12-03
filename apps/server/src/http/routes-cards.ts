import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Board, Status } from "../../../../packages/domain/src/board.js";
import { bodyOf, paramsOf } from "./serialize.js";

export function registerCardWrites(
  f: FastifyInstance,
  base: string,
  store: Board,
  actorFor: (request: FastifyRequest) => string | undefined,
) {
  f.post(`${base}/tasks`, async (request) =>
    store.createTask(paramsOf<{ p: string }>(request).p, bodyOf(request) as never, actorFor(request)),
  );
  f.delete(`${base}/tasks/:t`, async (request) => {
    const { p, t } = paramsOf<{ p: string; t: string }>(request);
    return store.deleteTask(p, t, actorFor(request));
  });
  f.post(`${base}/reorder`, async (request) => {
    const body = bodyOf(request);
    return store.reorder(paramsOf<{ p: string }>(request).p, body.status as Status, body.taskIds as string[], actorFor(request));
  });
  f.post(`${base}/tasks/:t/release`, async (request) => {
    const { p, t } = paramsOf<{ p: string; t: string }>(request);
    return store.release(p, t, actorFor(request));
  });
  f.post(`${base}/tasks/:t/unblock`, async (request) => {
    const { p, t } = paramsOf<{ p: string; t: string }>(request);
    return store.clearBlock(p, t, actorFor(request));
  });
  f.post(`${base}/tasks/:t/revise`, async (request) => {
    const { p, t } = paramsOf<{ p: string; t: string }>(request);
    return store.revise(p, t, bodyOf(request).note as string, actorFor(request));
  });
}
