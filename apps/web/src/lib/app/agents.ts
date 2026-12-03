import { writable } from "svelte/store";
import type { AgentKey } from "../types";
import { NETWORK_MESSAGE } from "../api/client";

export type About = { version: string; license: string; source: string | null };
export type NewAgent = { name: string; token: string };

export type AgentDeps = {
  sendRequest: (url: string, init?: RequestInit) => Promise<Response | null>;
  write: (url: string, method: string, body?: unknown) => Promise<boolean>;
  readError: (response: Response) => Promise<string>;
  setError: (message: string) => void;
  confirm: (message: string) => boolean;
};

export function createAgentSettings(deps: AgentDeps) {
  const agentKeys = writable<AgentKey[]>([]);

  const newAgent = writable<NewAgent | null>(null);
  const about = writable<About | null>(null);

  async function loadAbout() {
    const response = await deps.sendRequest("/api/about");
    if (response?.ok) about.set((await response.json()) as About);
  }

  async function loadAgentKeys() {
    const response = await deps.sendRequest("/api/agent-keys");
    if (response?.ok) agentKeys.set((await response.json()) as AgentKey[]);
  }

  async function createAgent(name: string) {
    const response = await deps.sendRequest("/api/agent-keys", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!response) {
      deps.setError(NETWORK_MESSAGE);
      return;
    }
    if (!response.ok) {
      deps.setError(await deps.readError(response));
      return;
    }
    const created = (await response.json()) as AgentKey & { token: string };
    newAgent.set({ name: created.name, token: created.token });
    await loadAgentKeys();
  }

  async function revokeAgent(key: AgentKey) {
    if (!deps.confirm(`Revoke ${key.name}? It stops working at once, and a revoked key cannot be turned back on.`)) return;
    if (await deps.write(`/api/agent-keys/${key.id}`, "DELETE")) await loadAgentKeys();
  }

  async function removeAgent(key: AgentKey) {
    if (!deps.confirm(`Remove ${key.name} from the list? Its past changes stay on the board.`)) return;
    if (await deps.write(`/api/agent-keys/${key.id}/remove`, "DELETE")) await loadAgentKeys();
  }

  return { agentKeys, newAgent, about, loadAbout, loadAgentKeys, createAgent, revokeAgent, removeAgent };
}
