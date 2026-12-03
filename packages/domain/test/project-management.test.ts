import { describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Board } from "../src/board.js";

describe("project management", () => {
  it("renames a project and rejects an empty name", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    expect(board.renameProject(project.id, "  Launch plan  ").name).toBe("Launch plan");
    expect(() => board.renameProject(project.id, "   ")).toThrow("Project name is required");
    expect(board.project(project.id).name).toBe("Launch plan");
    board.db.close();
  });

  it("deletes a project with its tasks and whiteboard items, and keeps the other projects", () => {
    const board = new Board(":memory:");
    const kept = board.projects[0];
    const doomed = board.createProject("Doomed");
    const keptTask = board.createTask(kept.id, { title: "Keep me", status: "ready" });
    const doomedTask = board.createTask(doomed.id, { title: "Remove me", status: "ready" });
    board.createCanvasItem(doomed.id, { kind: "sticky", x: 0, y: 0, w: 200, h: 160, text: "gone" });
    board.createCanvasItem(kept.id, { kind: "sticky", x: 0, y: 0, w: 200, h: 160, text: "stays" });
    board.deleteProject(doomed.id);
    expect(board.projects.map((project) => project.id)).toEqual([kept.id]);
    expect(board.list(kept.id).map((task) => task.id)).toEqual([keptTask.id]);
    expect(() => board.getTask(doomed.id, doomedTask.id)).toThrow();
    expect(board.listCanvas(kept.id).map((item) => item.text)).toEqual(["stays"]);
    expect(board.db.prepare("SELECT COUNT(*) AS n FROM canvas_items WHERE project_id=?").get(doomed.id)).toEqual({ n: 0 });
    board.db.close();
  });

  it("refuses to delete the last remaining project", () => {
    const board = new Board(":memory:");
    expect(() => board.deleteProject(board.projects[0].id)).toThrow("Keep at least one project");
    expect(board.projects).toHaveLength(1);
    board.db.close();
  });

  it("stores a trimmed description with a new project, and empty by default", () => {
    const board = new Board(":memory:");
    expect(board.projects[0].description).toBe("");
    const project = board.createProject("Relaunch", "  Ship the new site by March.  ");
    expect(project.description).toBe("Ship the new site by March.");
    expect(board.createProject("Plain").description).toBe("");
    board.db.close();
  });

  it("updates a description and refuses one that is too long", () => {
    const board = new Board(":memory:");
    const project = board.createProject("Relaunch");
    expect(board.setProjectDescription(project.id, "Two weeks of work.").description).toBe("Two weeks of work.");
    expect(board.setProjectDescription(project.id, "").description).toBe("");
    expect(() => board.setProjectDescription(project.id, "x".repeat(281))).toThrow("280 characters or fewer");
    expect(board.project(project.id).description).toBe("");
    board.db.close();
  });

  it("adds the description column to an existing database and keeps its projects", () => {
    const dir = mkdtempSync(join(tmpdir(), "taskazi-project-"));
    const path = join(dir, "taskazi.sqlite");
    try {
      const first = new Board(path);
      first.createProject("Existing");
      first.db.exec("ALTER TABLE projects DROP COLUMN description");
      first.db.close();

      const reopened = new Board(path);
      expect(reopened.projects.map((project) => [project.name, project.description])).toEqual([
        ["My Taskazi board", ""],
        ["Existing", ""],
      ]);
      reopened.db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("keeps a project's whiteboard when its delete cannot be saved", () => {
    const board = new Board(":memory:");
    const doomed = board.createProject("Doomed");
    board.createCanvasItem(doomed.id, { kind: "sticky", x: 0, y: 0, w: 200, h: 160, text: "kept" });

    vi.spyOn(board as unknown as { save: () => void }, "save").mockImplementation(() => {
      throw Error("The database is busy");
    });
    expect(() => board.deleteProject(doomed.id)).toThrow("The database is busy");
    expect(board.listCanvas(doomed.id).map((item) => item.text)).toEqual(["kept"]);
    board.db.close();
  });

  it("retries an edit that another open copy of the board made stale", () => {
    const dir = mkdtempSync(join(tmpdir(), "taskazi-project-"));
    const path = join(dir, "taskazi.sqlite");
    try {
      const first = new Board(path);
      const project = first.projects[0];
      const second = new Board(path);
      second.renameProject(project.id, "Renamed elsewhere");

      first.editProject(project.id, { description: "Written here" });
      expect(first.project(project.id)).toMatchObject({ name: "Renamed elsewhere", description: "Written here" });
      first.db.close();
      second.db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
