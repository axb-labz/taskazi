import { describe, expect, it } from "vitest";
import { agentClient } from "../src/agent-client.js";

function answering(status: number, body: string, seen: { url?: string; init?: RequestInit } = {}) {
  return async (url: string, init: RequestInit) => {
    seen.url = url;
    seen.init = init;
    return new Response(body, { status });
  };
}

async function refusal(run: Promise<unknown>): Promise<Error> {
  try {
    await run;
  } catch (error) {
    return error as Error;
  }
  throw Error("The call was expected to fail");
}

function unreachable(code: string) {
  return async () => {
    const cause = Object.assign(new Error(`connect ${code}`), { code });
    throw new TypeError("fetch failed", { cause });
  };
}

describe("agent client", () => {
  it("sends the key as a bearer credential and returns the parsed answer", async () => {
    const seen: { url?: string; init?: RequestInit } = {};
    const call = agentClient({ base: "http://127.0.0.1:4179", credential: "tzk_test", fetch: answering(200, '{"id":"p_1"}', seen) });
    expect(await call("GET", "/api/agent/projects")).toEqual({ id: "p_1" });
    expect(seen.url).toBe("http://127.0.0.1:4179/api/agent/projects");
    expect((seen.init?.headers as Record<string, string>).authorization).toBe("Bearer tzk_test");
  });

  it("says where it tried to connect and what to check when the board is not running", async () => {
    const call = agentClient({ base: "http://127.0.0.1:4179", credential: "k", fetch: unreachable("ECONNREFUSED") });
    const error = await refusal(call("GET", "/api/agent/projects"));
    expect(error.message).toContain("Taskazi is not reachable at http://127.0.0.1:4179");
    expect(error.message).toContain("ECONNREFUSED");
    expect(error.message).toContain("docker compose up -d");
  });

  it("names the key when the credential is refused, and says where to get a new one", async () => {
    const call = agentClient({
      base: "http://127.0.0.1:4179",
      credential: "k",
      fetch: answering(401, '{"error":"Invalid project agent credential"}'),
    });
    const error = await refusal(call("GET", "/api/agent/projects"));
    expect(error.message).toContain("Invalid project agent credential");
    expect(error.message).toContain("TASKAZI_AGENT_TOKEN");
    expect(error.message).toContain("Settings → Agents");
  });

  it("explains a host the board refuses, and names the addresses it accepts", async () => {
    const call = agentClient({
      base: "http://host.docker.internal:4179",
      credential: "k",
      fetch: answering(403, '{"error":"Only local requests are accepted"}'),
    });
    const error = await refusal(call("GET", "/api/agent/projects"));
    expect(error.message).toContain("Only local requests are accepted");
    expect(error.message).toContain("127.0.0.1");
    expect(error.message).toContain("localhost");
  });

  it("passes on the board's own message for other refusals, such as a busy agent", async () => {
    const call = agentClient({
      base: "http://127.0.0.1:4179",
      credential: "k",
      fetch: answering(429, '{"error":"This agent is sending requests too quickly. Wait a minute, then try again."}'),
    });
    const error = await refusal(call("GET", "/api/agent/projects"));
    expect(error.message).toBe("This agent is sending requests too quickly. Wait a minute, then try again.");
  });

  it("falls back to the status code when a refusal has no readable message", async () => {
    const call = agentClient({ base: "http://127.0.0.1:4179", credential: "k", fetch: answering(500, "<html>oops</html>") });
    const error = await refusal(call("GET", "/api/agent/projects"));
    expect(error.message).toBe("Taskazi API 500");
  });
});
