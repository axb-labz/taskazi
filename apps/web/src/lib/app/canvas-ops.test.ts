import { describe, expect, it, vi } from "vitest";
import { NETWORK_MESSAGE } from "../api/client";
import type { CanvasOp } from "../canvas/whiteboard";
import { sendCanvasOps } from "./canvas-ops";

const readError = async () => "Refused by the server";

describe("sendCanvasOps", () => {
  it("creates, updates and deletes items at their own addresses, in order", async () => {
    const send = vi.fn(async () => new Response("{}", { status: 200 }));
    const ops = [
      { type: "create", item: { kind: "sticky" } },
      { type: "update", id: "i1", patch: { x: 5 } },
      { type: "delete", id: "i2" },
    ] as unknown as CanvasOp[];
    expect(await sendCanvasOps(ops, "p1", send, readError)).toBe("");
    expect(send).toHaveBeenNthCalledWith(1, "/api/projects/p1/canvas/items", expect.objectContaining({ method: "POST" }));
    expect(send).toHaveBeenNthCalledWith(2, "/api/projects/p1/canvas/items/i1", expect.objectContaining({ method: "PATCH" }));
    expect(send).toHaveBeenNthCalledWith(3, "/api/projects/p1/canvas/items/i2", { method: "DELETE" });
  });

  it("stops at the first refusal and reports the server's reason", async () => {
    const send = vi.fn(async () => new Response("no", { status: 409 }));
    const ops = [
      { type: "delete", id: "a" },
      { type: "delete", id: "b" },
    ] as CanvasOp[];
    expect(await sendCanvasOps(ops, "p1", send, readError)).toBe("Refused by the server");
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("reports that the API could not be reached", async () => {
    const send = vi.fn(async () => null);
    expect(await sendCanvasOps([{ type: "delete", id: "a" }] as CanvasOp[], "p1", send, readError)).toBe(NETWORK_MESSAGE);
  });
});
