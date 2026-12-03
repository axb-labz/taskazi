import { agentChanges } from "./agent-feed.js";
import { agentForToken, createAgentKey, listAgentKeys, removeAgentKey, revokeAgentKey } from "./agent-keys.js";
import type { AgentPrincipal, BoardChange } from "./types.js";
import { TaskBoard } from "./board-tasks.js";

export abstract class AgentBoard extends TaskBoard {
  createAgentKey(name: unknown) {
    return createAgentKey(this.db, name);
  }
  listAgentKeys() {
    return listAgentKeys(this.db);
  }
  revokeAgentKey(id: string) {
    return revokeAgentKey(this.db, id);
  }
  removeAgentKey(id: string) {
    return removeAgentKey(this.db, id);
  }
  agentForToken(token: string): AgentPrincipal | undefined {
    return agentForToken(this.db, token);
  }
  agentChanges(principal: AgentPrincipal): BoardChange[] {
    return agentChanges(this.db, principal);
  }
}
