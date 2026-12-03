import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Board } from "../src/board.js";

describe("rich task content", () => {
  it("normalizes checklist items and persists checked state and order across reopen", () => {
    const base = tmpdir();
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "taskazi-checklist-"));
    const path = join(dir, "checklist.sqlite");
    let board = new Board(path);
    const project = board.projects[0];
    const task = board.createTask(project.id, {
      title: "Checklist task",
      checklist: ["First", "Second"],
    });

    expect(task.checklist.map((item) => item.text)).toEqual(["First", "Second"]);
    const first = task.checklist[0];
    const second = task.checklist[1];
    board.edit(project.id, task.id, {
      checklist: [
        { id: first.id, text: "First", checked: true },
        { id: second.id, text: "Second", checked: false },
      ],
    });

    board.edit(project.id, task.id, {
      checklist: [
        { id: second.id, text: "Second", checked: false },
        { id: first.id, text: "First", checked: true },
      ],
    });
    expect(board.getTask(project.id, task.id).checklist).toMatchObject([
      { id: second.id, text: "Second", checked: false },
      { id: first.id, text: "First", checked: true },
    ]);
    board.db.close();

    board = new Board(path);
    expect(board.getTask(project.id, task.id).checklist).toMatchObject([
      { id: second.id, text: "Second", checked: false },
      { id: first.id, text: "First", checked: true },
    ]);
    board.db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("migrates a normalized schema that predates description_json and normalizes legacy checklist strings", () => {
    const base = tmpdir();
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "taskazi-normalized-legacy-"));
    const path = join(dir, "legacy-normalized.sqlite");
    const old = new DatabaseSync(path);
    old.exec(`
      CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
      INSERT INTO schema_migrations(version, applied_at) VALUES(1, '2026-01-01T00:00:00.000Z');
      CREATE TABLE projects(id TEXT PRIMARY KEY, name TEXT NOT NULL);
      CREATE TABLE tasks(
        id TEXT PRIMARY KEY, project_id TEXT NOT NULL, goal_id TEXT, title TEXT NOT NULL,
        brief TEXT NOT NULL, criteria_json TEXT NOT NULL, status TEXT NOT NULL,
        position INTEGER NOT NULL, blocker TEXT, evidence_json TEXT,
        priority TEXT NOT NULL DEFAULT 'normal', due_date TEXT,
        labels_json TEXT NOT NULL DEFAULT '[]', checklist_json TEXT NOT NULL DEFAULT '[]'
      );
      CREATE TABLE attempts(task_id TEXT NOT NULL, token TEXT PRIMARY KEY, actor TEXT NOT NULL, number INTEGER NOT NULL, active INTEGER NOT NULL);
      CREATE TABLE activity(id INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT NOT NULL, actor TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, at TEXT NOT NULL);
      INSERT INTO projects(id, name) VALUES('p_old', 'Old project');
      INSERT INTO tasks(id, project_id, title, brief, criteria_json, status, position, checklist_json)
        VALUES('t_old', 'p_old', 'Old task', '', '[]', 'inbox', 0, '["Keep this"]');
    `);
    old.close();

    const board = new Board(path);
    expect(board.getTask("p_old", "t_old").checklist).toMatchObject([{ text: "Keep this", checked: false }]);
    expect(
      (board.db.prepare("PRAGMA table_info(tasks)").all() as { name: string }[]).some((column) => column.name === "description_json"),
    ).toBe(true);
    board.db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("accepts safe link and image references but rejects unsafe schemes and active markup", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const safe = board.createTask(project.id, {
      title: "References",
      description: [
        { type: "paragraph", children: [{ text: "Context" }] },
        { type: "link", url: "https://example.com/docs", children: [{ text: "Docs" }] },
        { type: "link", url: "https://example.com", children: [{ text: "Home" }] },
        { type: "image", url: "https://example.com/diagram.png", alt: "Architecture diagram" },
        { type: "image", url: "https://example.com", alt: "Root image" },
      ],
    });
    expect(safe.description).toHaveLength(5);
    expect(() =>
      board.createTask(project.id, {
        title: "Unsafe link",
        description: [{ type: "link", url: "javascript:alert(1)", children: [{ text: "Run" }] }],
      }),
    ).toThrow("Invalid description");
    expect(() =>
      board.edit(project.id, safe.id, {
        description: [{ type: "image", url: "/home/user/private.png", alt: "Private" }],
      }),
    ).toThrow("Invalid description");
    expect(() =>
      board.edit(project.id, safe.id, {
        description: [{ type: "paragraph", children: [{ text: "<script>alert(1)</script>" }] }],
      }),
    ).toThrow("Invalid description");
    expect(() =>
      board.edit(project.id, safe.id, {
        description: [{ type: "paragraph", children: [{ text: "See /home/user/private.png" }] }],
      }),
    ).toThrow("Invalid description");
    for (const description of [
      [{ type: "paragraph", children: [{ text: "bad\u0000text" }] }],
      [{ type: "paragraph", children: [{ text: "bad\ntext" }] }],
      [{ type: "image", url: "https://example.com/image.png", alt: "bad\talt" }],
      [{ type: "paragraph", children: [] }],
      [{ type: "link", url: "https://example.com", children: [] }],
    ] as never[]) {
      expect(() => board.edit(project.id, safe.id, { description })).toThrow("Invalid description");
    }
    board.db.close();
  });

  it("keeps the non-destructive export compatible with rich task data", () => {
    const base = tmpdir();
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "taskazi-export-phase3-"));
    const source = join(dir, "source.sqlite");
    const exported = join(dir, "exported.sqlite");
    const board = new Board(source);
    const project = board.projects[0];
    const task = board.createTask(project.id, {
      title: "Export me",
      checklist: [{ text: "Done", checked: true }],
      description: [{ type: "image", url: "https://example.com/export.png", alt: "Exported image" }],
    });
    writeFileSync(exported, board.exportDatabase());
    board.db.close();
    const reopened = new Board(exported);
    expect(reopened.getTask(project.id, task.id).checklist[0]).toMatchObject({ text: "Done", checked: true });
    expect(reopened.getTask(project.id, task.id).description).toEqual([
      { type: "image", url: "https://example.com/export.png", alt: "Exported image" },
    ]);
    reopened.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
});
