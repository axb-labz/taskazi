// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SqlRow = Record<string, any>;

import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DEFAULT_TASK_COLOUR, RENAMED_COLOURS, TASK_COLOURS } from "./colours.js";
import { ensureCanvasSchema } from "./canvas.js";

export function openDatabase(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);

  db.exec("PRAGMA busy_timeout = 5000");

  if (path !== ":memory:") db.exec("PRAGMA journal_mode = WAL");
  return db;
}

export function ensureSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,project_id TEXT NOT NULL REFERENCES projects(id),title TEXT NOT NULL,brief TEXT NOT NULL,status TEXT NOT NULL,position INTEGER NOT NULL,blocker TEXT,evidence_json TEXT,priority TEXT NOT NULL DEFAULT 'normal',due_date TEXT,labels_json TEXT NOT NULL DEFAULT '[]',checklist_json TEXT NOT NULL DEFAULT '[]',description_json TEXT NOT NULL DEFAULT '[]');
    CREATE TABLE IF NOT EXISTS activity(id INTEGER PRIMARY KEY AUTOINCREMENT,task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,actor TEXT NOT NULL,kind TEXT NOT NULL,text TEXT NOT NULL,at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS agent_keys(id TEXT PRIMARY KEY,name TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL,revoked_at TEXT);
    CREATE TABLE IF NOT EXISTS canvas_log(id INTEGER PRIMARY KEY AUTOINCREMENT,project_id TEXT NOT NULL,item_id TEXT NOT NULL,actor TEXT NOT NULL,kind TEXT NOT NULL,text TEXT NOT NULL,at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS removed_tasks(id INTEGER PRIMARY KEY AUTOINCREMENT,project_id TEXT NOT NULL,title TEXT NOT NULL,actor TEXT NOT NULL,at TEXT NOT NULL);
  `);
  addMissingColumns(db, "state", [["version", "INTEGER NOT NULL DEFAULT 0"]]);
  addMissingColumns(db, "projects", [["description", "TEXT NOT NULL DEFAULT ''"]]);

  addMissingColumns(db, "agent_keys", [
    ["seen_activity", "INTEGER NOT NULL DEFAULT 0"],
    ["seen_canvas", "INTEGER NOT NULL DEFAULT 0"],
    ["seen_removed", "INTEGER NOT NULL DEFAULT 0"],
  ]);

  dropColumns(db, "projects", ["agent_access"]);
  dropColumns(db, "agent_keys", ["last_used_at"]);

  dropColumns(db, "tasks", ["goal_id", "criteria_json"]);
  db.exec("DROP TABLE IF EXISTS attempts");

  db.exec("UPDATE tasks SET status='inbox' WHERE status='draft'");
  addMissingColumns(db, "tasks", [
    ["priority", "TEXT NOT NULL DEFAULT 'normal'"],
    ["due_date", "TEXT"],
    ["start_date", "TEXT"],
    ["labels_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["checklist_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["description_json", "TEXT NOT NULL DEFAULT '[]'"],
    ["color_key", "TEXT"],
  ]);
  ensureCanvasSchema(db);
  renameColours(db);
}

function dropColumns(db: DatabaseSync, table: string, columns: string[]): void {
  const existing = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((column) => column.name));
  for (const name of columns) if (existing.has(name)) db.exec(`ALTER TABLE ${table} DROP COLUMN ${name}`);
}

function addMissingColumns(db: DatabaseSync, table: string, columns: [string, string][]): void {
  const existing = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((column) => column.name));
  for (const [name, definition] of columns) {
    if (!existing.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
  }
}

function renameColours(db: DatabaseSync): void {
  for (const [from, to] of Object.entries(RENAMED_COLOURS)) db.prepare("UPDATE tasks SET color_key=? WHERE color_key=?").run(to, from);
  const known = TASK_COLOURS.map((name) => `'${name}'`).join(",");
  db.exec(`UPDATE tasks SET color_key='${DEFAULT_TASK_COLOUR}' WHERE color_key IS NULL OR color_key NOT IN (${known})`);
}

export function importedBefore(db: DatabaseSync): boolean {
  return Boolean(db.prepare("SELECT version FROM schema_migrations WHERE version=1").get());
}

export function legacySnapshot(db: DatabaseSync): { projects?: unknown[]; tasks?: unknown[] } | undefined {
  const row = db.prepare("SELECT payload FROM state WHERE id=1").get() as { payload: string } | undefined;
  return row?.payload ? (JSON.parse(row.payload) as { projects?: unknown[]; tasks?: unknown[] }) : undefined;
}
