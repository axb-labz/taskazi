import { copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const BACKUP_TABLES = ["projects", "tasks"] as const;

export function inspectBackup(path: string): { projects: number } {
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(path, { readOnly: true });
    const tables = new Set(
      (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((row) => row.name),
    );
    if (!BACKUP_TABLES.every((table) => tables.has(table))) throw Error("This file is not a Taskazi backup.");
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM projects").get() as { n: number };
    return { projects: Number(n) };
  } catch (error) {
    if (error instanceof Error && error.message === "This file is not a Taskazi backup.") throw error;
    throw Error("This file is not a Taskazi backup.");
  } finally {
    db?.close();
  }
}

export function stageCopy(path: string): string {
  const copy = join(tmpdir(), `taskazi-import-${randomUUID()}.sqlite`);
  copyFileSync(path, copy);
  return copy;
}

export function removeCopy(path: string): void {
  rmSync(path, { force: true });
}
