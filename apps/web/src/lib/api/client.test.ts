// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { NETWORK_MESSAGE, readError, readJson, requireResponse, sendRequest } from "./client";

afterEach(() => vi.unstubAllGlobals());

describe("API client", () => {
  it("returns null, not an exception, when the request never reaches the server", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    expect(await sendRequest("/api/projects")).toBeNull();
    expect(NETWORK_MESSAGE).toContain("could not reach the API");
  });

  it("gives back the server's own message for a refusal", async () => {
    const response = new Response(JSON.stringify({ error: "Task title is required" }), { status: 400 });
    expect(await readError(response)).toBe("Task title is required");
    await expect(readJson(new Response(JSON.stringify({ error: "Nope" }), { status: 400 }))).rejects.toThrow("Nope");
  });

  it("throws the network message for a caller that needs a response, instead of returning null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(requireResponse("/api/export", { method: "POST" })).rejects.toThrow(NETWORK_MESSAGE);
  });

  it("says what happened when the answer is not JSON", async () => {
    expect(await readError(new Response("<html>proxy</html>", { status: 502 }))).toBe("The server answered 502. Nothing was changed.");
  });
});
