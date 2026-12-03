import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";

describe("task colours", () => {
  it("starts slate and accepts any of the ten named colours", () => {
    const board = new Board(":memory:");
    const project = board.createProject("Colours");
    expect(board.createTask(project.id, { title: "Plain" }).color).toBe("slate");
    expect(board.createTask(project.id, { title: "Tagged", color: "teal" }).color).toBe("teal");
    expect(board.createTask(project.id, { title: "Orange", color: "orange" }).color).toBe("orange");
    expect(() => board.createTask(project.id, { title: "Removed", color: "sky" as never })).toThrow("Invalid colour");
  });

  it("rejects colours outside the palette, on create and on edit", () => {
    const board = new Board(":memory:");
    const project = board.createProject("Colours");
    const task = board.createTask(project.id, { title: "Check" });
    expect(() => board.createTask(project.id, { title: "Bad", color: "mauve" as never })).toThrow("Invalid colour");
    expect(() => board.edit(project.id, task.id, { color: "#ff8800" as never })).toThrow("Invalid colour");
    expect(task.color).toBe("slate");
  });

  it("can be changed on edit, but never cleared", () => {
    const board = new Board(":memory:");
    const project = board.createProject("Colours");
    const task = board.createTask(project.id, { title: "Change me", color: "blue" });
    expect(board.edit(project.id, task.id, { color: "violet" }).color).toBe("violet");
    expect(() => board.edit(project.id, task.id, { color: null as never })).toThrow("Invalid colour");
    expect(board.edit(project.id, task.id, { title: "Renamed" }).color).toBe("violet");
  });

  it("carries old names and missing colours forward as the palette changes", () => {
    const path = join(mkdtempSync(join(tmpdir(), "taskazi-colour-")), "board.sqlite");
    const first = new Board(path);
    const project = first.createProject("Legacy");
    const task = first.createTask(project.id, { title: "Old colour", color: "teal" });

    const raw = (first as unknown as { db: { prepare(sql: string): { run(...args: unknown[]): unknown } } }).db;
    raw.prepare("UPDATE tasks SET color_key='gold' WHERE id=?").run(task.id);
    const second = new Board(path);
    expect(second.getTask(project.id, task.id).color).toBe("yellow");
    raw.prepare("UPDATE tasks SET color_key=NULL WHERE id=?").run(task.id);
    expect(new Board(path).getTask(project.id, task.id).color).toBe("slate");
  });

  it("survives a restart", () => {
    const path = join(mkdtempSync(join(tmpdir(), "taskazi-colour-")), "board.sqlite");
    const first = new Board(path);
    const project = first.createProject("Persisted");
    const task = first.createTask(project.id, { title: "Keep my colour", color: "orange" });
    const reopened = new Board(path);
    expect(reopened.getTask(project.id, task.id).color).toBe("orange");
  });
});
