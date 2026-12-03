import { get } from "svelte/store";
import { describe, expect, it, vi } from "vitest";
import type { AgentKey } from "../types";
import { createAgentSettings, type AgentDeps } from "./agents";

const key = { id: "k1", name: "Claude Code" } as AgentKey;

function deps(overrides: Partial<AgentDeps> = {}): AgentDeps {
  return {
    sendRequest: vi.fn(async () => null),
    write: vi.fn(async () => true),
    readError: vi.fn(async () => "Server said no"),
    setError: vi.fn(),
    confirm: vi.fn(() => true),
    ...overrides,
  };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("createAgentSettings", () => {
  it("loads the server's description of itself", async () => {
    const about = { version: "0.1.0", license: "AGPL-3.0-only", source: null };
    const settings = createAgentSettings(deps({ sendRequest: vi.fn(async () => json(about)) }));
    await settings.loadAbout();
    expect(get(settings.about)).toEqual(about);
  });

  it("keeps the description empty when the server does not answer with success", async () => {
    const settings = createAgentSettings(deps({ sendRequest: vi.fn(async () => json({}, 500)) }));
    await settings.loadAbout();
    expect(get(settings.about)).toBeNull();
  });

  it("loads the connected agents, and leaves the list alone when the request fails", async () => {
    const settings = createAgentSettings(deps({ sendRequest: vi.fn(async () => json([key])) }));
    await settings.loadAgentKeys();
    expect(get(settings.agentKeys)).toEqual([key]);

    const unreachable = createAgentSettings(deps());
    await unreachable.loadAgentKeys();
    expect(get(unreachable.agentKeys)).toEqual([]);
  });

  it("shows the new token once, then reloads the list", async () => {
    const sendRequest = vi
      .fn<(url: string, init?: RequestInit) => Promise<Response | null>>()
      .mockResolvedValueOnce(json({ ...key, token: "secret-token" }))
      .mockResolvedValueOnce(json([key]));
    const settings = createAgentSettings(deps({ sendRequest }));
    await settings.createAgent("Claude Code");
    expect(get(settings.newAgent)).toEqual({ name: "Claude Code", token: "secret-token" });
    expect(sendRequest).toHaveBeenNthCalledWith(1, "/api/agent-keys", expect.objectContaining({ method: "POST" }));
    expect(sendRequest).toHaveBeenNthCalledWith(2, "/api/agent-keys");
    expect(get(settings.agentKeys)).toEqual([key]);
  });

  it("says the API could not be reached, and creates nothing", async () => {
    const d = deps();
    const settings = createAgentSettings(d);
    await settings.createAgent("Claude Code");
    expect(d.setError).toHaveBeenCalledWith(expect.stringContaining("could not reach the API"));
    expect(get(settings.newAgent)).toBeNull();
  });

  it("shows the server's reason when a key is refused", async () => {
    const d = deps({ sendRequest: vi.fn(async () => json({ error: "name taken" }, 409)) });
    const settings = createAgentSettings(d);
    await settings.createAgent("Claude Code");
    expect(d.readError).toHaveBeenCalled();
    expect(d.setError).toHaveBeenCalledWith("Server said no");
    expect(get(settings.newAgent)).toBeNull();
  });

  it("revokes a key after the person confirms, then reloads the list", async () => {
    const d = deps({ sendRequest: vi.fn(async () => json([])) });
    const settings = createAgentSettings(d);
    await settings.revokeAgent(key);
    expect(d.confirm).toHaveBeenCalledWith(expect.stringContaining("Revoke Claude Code?"));
    expect(d.write).toHaveBeenCalledWith("/api/agent-keys/k1", "DELETE");
    expect(d.sendRequest).toHaveBeenCalledWith("/api/agent-keys");
  });

  it("does nothing when the person cancels the revoke", async () => {
    const d = deps({ confirm: vi.fn(() => false) });
    await createAgentSettings(d).revokeAgent(key);
    expect(d.write).not.toHaveBeenCalled();
    expect(d.sendRequest).not.toHaveBeenCalled();
  });

  it("leaves the list as it was when the revoke is not saved", async () => {
    const d = deps({ write: vi.fn(async () => false) });
    await createAgentSettings(d).revokeAgent(key);
    expect(d.sendRequest).not.toHaveBeenCalled();
  });

  it("removes a revoked key from the list after the person confirms, then reloads the list", async () => {
    const d = deps({ sendRequest: vi.fn(async () => json([])) });
    await createAgentSettings(d).removeAgent({ ...key, revokedAt: "2026-11-26T10:00:00.000Z" });
    expect(d.confirm).toHaveBeenCalledWith(expect.stringContaining("Remove Claude Code from the list?"));
    expect(d.write).toHaveBeenCalledWith("/api/agent-keys/k1/remove", "DELETE");
    expect(d.sendRequest).toHaveBeenCalledWith("/api/agent-keys");
  });
});
