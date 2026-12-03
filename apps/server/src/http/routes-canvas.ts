import type { FastifyInstance, FastifyRequest } from "fastify";
import type { Board } from "../../../../packages/domain/src/board.js";
import { bodyOf, paramsOf } from "./serialize.js";

export function registerCanvasWrites(
  f: FastifyInstance,
  base: string,
  store: Board,
  actorFor: (request: FastifyRequest) => string | undefined,
) {
  f.post(`${base}/canvas/items`, async (request) =>
    store.createCanvasItem(paramsOf<{ p: string }>(request).p, bodyOf(request) as never, actorFor(request)),
  );
  f.patch(`${base}/canvas/items/:id`, async (request) => {
    const { p, id } = paramsOf<{ p: string; id: string }>(request);
    return store.updateCanvasItem(p, id, bodyOf(request) as never, actorFor(request));
  });
}
