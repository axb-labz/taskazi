import type { FastifyReply } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import { failure } from "../src/http/errors.js";
import { NotFoundError } from "../../../packages/domain/src/errors.js";

function recordingReply() {
  const sent: { status: number; body: unknown }[] = [];
  const reply = {
    code(status: number) {
      return {
        send(body: unknown) {
          sent.push({ status, body });
          return body;
        },
      };
    },
  };
  return { reply: reply as unknown as FastifyReply, sent };
}

const withStatus = (message: string, statusCode: number) => Object.assign(new Error(message), { statusCode });

afterEach(() => vi.restoreAllMocks());

describe("failure", () => {
  it("passes a refusal through with its own status and reason", () => {
    const { reply, sent } = recordingReply();
    failure(withStatus("Key not found", 409), reply);
    expect(sent).toEqual([{ status: 409, body: { error: "Key not found" } }]);
  });

  it("says a body that is too large in plain words", () => {
    const { reply, sent } = recordingReply();
    failure(withStatus("Payload Too Large", 413), reply);
    expect(sent).toEqual([{ status: 413, body: { error: "Request body is too large" } }]);
  });

  it("hides the details of a fault and logs them on the server", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { reply, sent } = recordingReply();
    failure(new TypeError("Cannot read properties of undefined"), reply);
    expect(sent).toEqual([{ status: 500, body: { error: "Something went wrong on the server. Nothing was changed." } }]);
    expect(log).toHaveBeenCalled();
  });

  it("treats a database error as a fault too", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { reply, sent } = recordingReply();
    failure(new Error("SQLite: database is locked"), reply);
    expect(sent[0].status).toBe(500);
  });

  it("answers 404 for a missing item, and 400 for any other rule violation", () => {
    const { reply, sent } = recordingReply();
    failure(new NotFoundError("Task not found"), reply);
    failure(new Error("A task needs a title"), reply);

    failure(new Error("Task reference not found in this project"), reply);
    expect(sent).toEqual([
      { status: 404, body: { error: "Task not found" } },
      { status: 400, body: { error: "A task needs a title" } },
      { status: 400, body: { error: "Task reference not found in this project" } },
    ]);
  });

  it("gives a generic message when the failure is not an error at all", () => {
    const { reply, sent } = recordingReply();
    failure("boom", reply);
    expect(sent).toEqual([{ status: 400, body: { error: "Request failed" } }]);
  });
});
