import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { agentActor } from "./actors.js";
import { requireText } from "./input.js";
import { NotFoundError } from "./errors.js";
import type { AgentPrincipal } from "./types.js";
import type { SqlRow } from "./schema.js";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function createAgentKey(db: DatabaseSync, name: unknown) {
  const label = requireText(name, "Agent name", 40);

  if (db.prepare("SELECT 1 FROM agent_keys WHERE lower(trim(name))=lower(?)").get(label))
    throw Error("An agent key with this name already exists");
  const token = `tzk_${randomBytes(24).toString("base64url")}`;
  const key = { id: `ak_${randomUUID().slice(0, 8)}`, name: label, createdAt: new Date().toISOString() };

  const latest = (table: string) => (db.prepare(`SELECT COALESCE(MAX(id),0) AS id FROM ${table}`).get() as { id: number }).id;
  db.prepare("INSERT INTO agent_keys(id,name,token_hash,created_at,seen_activity,seen_canvas,seen_removed) VALUES(?,?,?,?,?,?,?)").run(
    key.id,
    key.name,
    hashToken(token),
    key.createdAt,
    latest("activity"),
    latest("canvas_log"),
    latest("removed_tasks"),
  );
  return { ...key, token };
}

export function listAgentKeys(db: DatabaseSync) {
  return (db.prepare("SELECT id,name,created_at,revoked_at FROM agent_keys ORDER BY created_at, id").all() as SqlRow[]).map((row) => ({
    id: row.id as string,
    name: row.name as string,
    createdAt: row.created_at as string,
    revokedAt: (row.revoked_at as string | null) ?? undefined,
  }));
}

export function revokeAgentKey(db: DatabaseSync, id: string) {
  const result = db.prepare("UPDATE agent_keys SET revoked_at=? WHERE id=? AND revoked_at IS NULL").run(new Date().toISOString(), id);
  if (Number(result.changes) === 0) throw new NotFoundError("Agent key not found");
  return { id };
}

export function removeAgentKey(db: DatabaseSync, id: string) {
  const row = db.prepare("SELECT revoked_at FROM agent_keys WHERE id=?").get(id) as { revoked_at: string | null } | undefined;
  if (!row) throw new NotFoundError("Agent key not found");
  if (!row.revoked_at) throw Error("Revoke the key before removing it from the list");
  db.prepare("DELETE FROM agent_keys WHERE id=?").run(id);
  return { id };
}

export function agentForToken(db: DatabaseSync, token: string): AgentPrincipal | undefined {
  const row = db.prepare("SELECT id,name FROM agent_keys WHERE token_hash=? AND revoked_at IS NULL").get(hashToken(token)) as
    { id: string; name: string } | undefined;
  return row ? { actor: agentActor(row.name), keyId: row.id } : undefined;
}
