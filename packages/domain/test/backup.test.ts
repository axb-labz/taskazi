import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Board } from "../src/board.js";

function tempDir() {
  return mkdtempSync(join(tmpdir(), "taskazi-backup-test-"));
}

function seeded() {
  const board = new Board(":memory:");
  const project = board.projects[0];
  board.renameProject(project.id, "Launch");
  const claimed = board.createTask(project.id, { title: "Write the pricing page", status: "ready", checklist: ["Draft copy"] });
  board.claim(project.id, claimed.id, "agent");
  board.update(project.id, claimed.id, "Halfway through", "agent");
  const blocked = board.createTask(project.id, { title: "Confirm tax settings", status: "inbox" });
  board.setBlocker(project.id, blocked.id, "Waiting on finance");
  const done = board.createTask(project.id, { title: "Sign the contract", status: "ready" });
  board.markDone(project.id, done.id);
  board.createCanvasItem(project.id, { kind: "sticky", x: 10, y: 20, w: 200, h: 160, text: "Kick-off notes" });
  return { board, project, claimed, blocked, done };
}

describe("backup import", () => {
  it("adds a backup as new projects, keeping content, history and the whiteboard", () => {
    const source = seeded();
    const dir = tempDir();
    const file = join(dir, "backup.sqlite");
    writeFileSync(file, source.board.exportDatabase());

    const target = new Board(":memory:");
    const originalProjects = target.projects.length;
    const result = target.importBackup(file);
    expect(result.projects).toBe(1);
    expect(target.projects).toHaveLength(originalProjects + 1);

    const imported = target.projects.find((item) => item.name === "Launch (imported)");
    expect(imported).toBeDefined();
    expect(imported!.id).not.toBe(source.project.id);

    const tasks = target.list(imported!.id);
    expect(tasks.map((task) => task.title).sort()).toEqual(["Confirm tax settings", "Sign the contract", "Write the pricing page"]);

    const copiedClaim = tasks.find((task) => task.title === "Write the pricing page")!;
    expect(copiedClaim.status).toBe("in_progress");
    expect(copiedClaim.events.map((event) => event.kind)).toContain("claimed");
    expect(copiedClaim.checklist.map((item) => item.text)).toEqual(["Draft copy"]);

    expect(tasks.find((task) => task.title === "Confirm tax settings")!.blocker).toBe("Waiting on finance");
    expect(tasks.find((task) => task.title === "Sign the contract")!.status).toBe("done");

    expect(target.listCanvas(imported!.id).map((item) => item.text)).toEqual(["Kick-off notes"]);

    expect(source.board.list(source.project.id)).toHaveLength(3);
    rmSync(dir, { recursive: true, force: true });
  });

  it("keeps the copy in step with the database after a reopen", () => {
    const source = seeded();
    const dir = tempDir();
    const file = join(dir, "backup.sqlite");
    writeFileSync(file, source.board.exportDatabase());
    const path = join(dir, "target.sqlite");
    const target = new Board(path);
    target.importBackup(file);
    target.db.close();
    const reopened = new Board(path);
    expect(reopened.projects.some((project) => project.name === "Launch (imported)")).toBe(true);
    expect(reopened.tasks.filter((task) => task.projectId !== reopened.projects[0].id)).toHaveLength(3);
    reopened.db.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it("refuses a file that is not a Taskazi backup, and leaves the board as it was", () => {
    const dir = tempDir();
    const text = join(dir, "notes.txt");
    writeFileSync(text, "just some notes");
    const board = new Board(":memory:");
    const before = board.projects.length;
    expect(() => board.importBackup(text)).toThrow("This file is not a Taskazi backup.");
    expect(board.projects).toHaveLength(before);
    rmSync(dir, { recursive: true, force: true });
  });

  it("refuses a database that has no Taskazi tables", () => {
    const dir = tempDir();
    const file = join(dir, "other.sqlite");
    const other = new DatabaseSync(file);
    other.exec("CREATE TABLE recipes (name TEXT)");
    other.close();
    expect(() => new Board(":memory:").importBackup(file)).toThrow("This file is not a Taskazi backup.");
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("backup keeps remarks", () => {
  it("exports and imports a card's notes with its history, under their authors", () => {
    const source = new Board(":memory:");
    const project = source.projects[0];
    const card = source.createTask(project.id, { title: "Remarks travel", status: "ready" });
    source.addNote(project.id, card.id, "Ask finance about VAT", "human");
    source.addNote(project.id, card.id, "Rate confirmed", "agent:Claude Code");
    const dir = tempDir();
    const file = join(dir, "backup.sqlite");
    writeFileSync(file, source.exportDatabase());

    const target = new Board(":memory:");
    target.importBackup(file);
    const imported = target.projects.find((item) => item.name.endsWith("(imported)"))!;
    const copied = target.list(imported.id).find((item) => item.title === "Remarks travel")!;
    expect(copied.events.filter((event) => event.kind === "note").map((event) => [event.actor, event.text])).toEqual([
      ["human", "Ask finance about VAT"],
      ["agent:Claude Code", "Rate confirmed"],
    ]);
    rmSync(dir, { recursive: true, force: true });
  });
});

describe("backup export", () => {
  it("exports the whole database, with each card's history", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Claimed work", status: "ready" });
    board.claim(project.id, task.id, "agent");
    const dir = tempDir();
    const file = join(dir, "export.sqlite");
    writeFileSync(file, board.exportDatabase());
    const copy = new DatabaseSync(file);
    const rows = copy.prepare("SELECT actor, kind FROM activity WHERE task_id=?").all(task.id) as { actor: string; kind: string }[];
    copy.close();
    expect(rows).toEqual(expect.arrayContaining([expect.objectContaining({ actor: "agent", kind: "claimed" })]));
    rmSync(dir, { recursive: true, force: true });
  });
  it("leaves out a task whose labels are not a list, and keeps the rest", () => {
    const source = new Board(":memory:");
    const project = source.projects[0];
    source.createTask(project.id, { title: "Keep me" });
    source.createTask(project.id, { title: "Bad labels" });
    const dir = tempDir();
    const file = join(dir, "backup.sqlite");
    writeFileSync(file, source.exportDatabase());

    const corrupt = new DatabaseSync(file);
    corrupt.exec(`UPDATE tasks SET labels_json = '"urgent"' WHERE title = 'Bad labels'`);
    corrupt.close();

    const target = new Board(":memory:");
    const result = target.importBackup(file);
    const imported = target.projects.find((item) => item.name.endsWith("(imported)"))!;
    expect(target.list(imported.id).map((task) => task.title)).toEqual(["Keep me"]);
    expect(result.skipped.join(" ")).toContain('"Bad labels" was left out');
    rmSync(dir, { recursive: true, force: true });
  });
});
