import type { CanvasOp } from "../canvas/whiteboard";
import { NETWORK_MESSAGE } from "../api/client";

export type Send = (url: string, init?: RequestInit) => Promise<Response | null>;

export async function sendCanvasOps(
  ops: CanvasOp[],
  project: string,
  send: Send,
  readError: (response: Response) => Promise<string>,
): Promise<string> {
  const json = { "content-type": "application/json" };
  for (const op of ops) {
    const response =
      op.type === "create"
        ? await send(`/api/projects/${project}/canvas/items`, { method: "POST", headers: json, body: JSON.stringify(op.item) })
        : op.type === "update"
          ? await send(`/api/projects/${project}/canvas/items/${op.id}`, { method: "PATCH", headers: json, body: JSON.stringify(op.patch) })
          : await send(`/api/projects/${project}/canvas/items/${op.id}`, { method: "DELETE" });
    if (!response) return NETWORK_MESSAGE;
    if (!response.ok) return readError(response);
  }
  return "";
}
