import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Board } from "../src/board.js";

describe("upgrading a database from the build with agent access", () => {
  it("drops the columns nothing reads any more, and keeps the board", () => {
    const folder = mkdtempSync(join(tmpdir(), "taskazi-upgrade-"));
    const path = join(folder, "board.sqlite");
    try {
      const seed = new Board(path);
      const project = seed.projects[0];
      seed.createTask(project.id, { title: "Survives the upgrade", status: "ready" });
      seed.createAgentKey("Claude Code");
      seed.db.close();

      const old = new DatabaseSync(path);
      old.exec("ALTER TABLE projects ADD COLUMN agent_access TEXT NOT NULL DEFAULT 'propose'");
      old.exec("ALTER TABLE agent_keys ADD COLUMN last_used_at TEXT");
      old.close();

      const upgraded = new Board(path);
      expect(upgraded.list(project.id).map((task) => task.title)).toEqual(["Survives the upgrade"]);
      expect(upgraded.listAgentKeys()).toHaveLength(1);
      const columns = (db: DatabaseSync, table: string) =>
        (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((column) => column.name);
      expect(columns(upgraded.db, "projects")).not.toContain("agent_access");
      expect(columns(upgraded.db, "agent_keys")).not.toContain("last_used_at");
      upgraded.db.close();

      const reopened = new Board(path);
      expect(reopened.projects.length).toBeGreaterThan(0);
      reopened.db.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
