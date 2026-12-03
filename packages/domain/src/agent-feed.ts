import type { DatabaseSync } from "node:sqlite";
import { actorName } from "./actors.js";
import type { AgentPrincipal, BoardChange } from "./types.js";
import type { SqlRow } from "./schema.js";

const CHANGE_BATCH = 200;

export function agentChanges(db: DatabaseSync, principal: AgentPrincipal): BoardChange[] {
  if (!principal.keyId) return [];
  const mark = db.prepare("SELECT seen_activity, seen_canvas, seen_removed FROM agent_keys WHERE id=?").get(principal.keyId) as
    { seen_activity: number; seen_canvas: number; seen_removed: number } | undefined;
  const seenActivity = mark?.seen_activity ?? 0;
  const seenCanvas = mark?.seen_canvas ?? 0;
  const seenRemoved = mark?.seen_removed ?? 0;
  const taskRows = db
    .prepare(
      `SELECT a.id, a.actor, a.kind, a.text, a.at, t.title AS subject, p.name AS project
       FROM activity a JOIN tasks t ON t.id = a.task_id JOIN projects p ON p.id = t.project_id
       WHERE a.id > ? ORDER BY a.id LIMIT ?`,
    )
    .all(seenActivity, CHANGE_BATCH) as SqlRow[];
  const canvasRows = db
    .prepare(
      `SELECT l.id, l.actor, l.kind, l.text, l.at, 'the whiteboard' AS subject, p.name AS project
       FROM canvas_log l JOIN projects p ON p.id = l.project_id
       WHERE l.id > ? ORDER BY l.id LIMIT ?`,
    )
    .all(seenCanvas, CHANGE_BATCH) as SqlRow[];
  const removedRows = db
    .prepare(
      `SELECT r.id, r.actor, 'deleted' AS kind, 'Card deleted' AS text, r.at, r.title AS subject, p.name AS project
       FROM removed_tasks r JOIN projects p ON p.id = r.project_id
       WHERE r.id > ? ORDER BY r.id LIMIT ?`,
    )
    .all(seenRemoved, CHANGE_BATCH) as SqlRow[];
  if (taskRows.length) db.prepare("UPDATE agent_keys SET seen_activity=? WHERE id=?").run(taskRows.at(-1)!.id, principal.keyId);
  if (canvasRows.length) db.prepare("UPDATE agent_keys SET seen_canvas=? WHERE id=?").run(canvasRows.at(-1)!.id, principal.keyId);
  if (removedRows.length) db.prepare("UPDATE agent_keys SET seen_removed=? WHERE id=?").run(removedRows.at(-1)!.id, principal.keyId);
  return [...taskRows, ...canvasRows, ...removedRows]
    .filter((row) => row.actor !== principal.actor)
    .map((row) => ({
      at: row.at as string,
      by: actorName(row.actor as string),
      project: row.project as string,
      subject: row.subject as string,
      kind: row.kind as string,
      text: row.text as string,
    }))
    .sort((a, b) => a.at.localeCompare(b.at));
}
