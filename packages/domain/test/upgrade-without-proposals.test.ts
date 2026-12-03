import { describe, it, expect } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Board } from "../src/board.js";

describe("upgrading a database from before proposals were removed", () => {
  it("drops the attempts table and the goal column, turns drafts into To do cards, and keeps the activity history", () => {
    const dir = mkdtempSync(join(tmpdir(), "taskazi-upgrade-"));
    const path = join(dir, "old.sqlite");
    const first = new Board(path);
    const project = first.projects[0];
    const task = first.createTask(project.id, { title: "Old work", status: "ready" });
    first.claim(project.id, task.id, "agent:Old");
    first.db.close();

    const old = new DatabaseSync(path);
    old.exec(
      "CREATE TABLE attempts(task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,token TEXT PRIMARY KEY,actor TEXT NOT NULL,number INTEGER NOT NULL,active INTEGER NOT NULL)",
    );
    old.prepare("INSERT INTO attempts(task_id,token,actor,number,active) VALUES(?,?,?,?,?)").run(task.id, "old-token", "agent:Old", 1, 0);
    old.exec("ALTER TABLE tasks ADD COLUMN goal_id TEXT");
    old.exec("ALTER TABLE tasks ADD COLUMN criteria_json TEXT NOT NULL DEFAULT '[]'");
    old
      .prepare("INSERT INTO tasks(id,project_id,title,brief,criteria_json,status,position) VALUES(?,?,?,?,?,?,?)")
      .run("t_draft", project.id, "Old draft", "", "[]", "draft", 9);
    old.close();

    const upgraded = new Board(path);
    const tables = (upgraded.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map(
      (row) => row.name,
    );
    expect(tables).not.toContain("attempts");
    const columns = (upgraded.db.prepare("PRAGMA table_info(tasks)").all() as { name: string }[]).map((column) => column.name);
    expect(columns).not.toContain("goal_id");
    expect(columns).not.toContain("criteria_json");
    expect(upgraded.getTask(project.id, "t_draft").status).toBe("inbox");
    expect(upgraded.getTask(project.id, task.id).events.some((event) => event.kind === "claimed" && event.actor === "agent:Old")).toBe(
      true,
    );
    upgraded.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
});
