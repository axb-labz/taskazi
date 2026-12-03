import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { Board } from "../src/board.js";

const PNG = "data:image/png;base64,iVBORw0KGgo=";

describe("whiteboard items", () => {
  it("persists items with their stacking order across reopen", () => {
    const path = join(tmpdir(), `taskazi-canvas-${Date.now()}.sqlite`);
    const board = new Board(path);
    const project = board.projects[0];
    board.createCanvasItem(project.id, { kind: "sticky", x: 10, y: 20, w: 200, h: 160, text: "First idea" });
    board.createCanvasItem(project.id, { kind: "shape", shape: "ellipse", x: 240, y: 20, w: 160, h: 120, color: "#246b58" });
    board.createCanvasItem(project.id, { kind: "text", x: 40, y: 260, w: 240, h: 40, text: "Heading" });
    board.db.close();

    const reopened = new Board(path);
    expect(reopened.listCanvas(project.id).map((item) => [item.kind, item.text, item.z])).toEqual([
      ["sticky", "First idea", 1],
      ["shape", "", 2],
      ["text", "Heading", 3],
    ]);
    reopened.db.close();
    rmSync(path, { force: true });
  });

  it("moves, restyles, reorders and removes items, scoped to the owning project", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const other = board.createProject("Other");
    const item = board.createCanvasItem(project.id, { kind: "shape", shape: "rect", x: 0, y: 0, w: 100, h: 80 });
    expect(board.updateCanvasItem(project.id, item.id, { x: 300, y: 120, color: "#a33b32", z: 9 })).toMatchObject({
      x: 300,
      y: 120,
      color: "#a33b32",
      z: 9,
    });
    expect(() => board.updateCanvasItem(other.id, item.id, { x: 1 })).toThrow("Canvas item not found");
    expect(() => board.deleteCanvasItem(other.id, item.id)).toThrow("Canvas item not found");
    board.deleteCanvasItem(project.id, item.id);
    expect(board.listCanvas(project.id)).toHaveLength(0);
    board.db.close();
  });

  it("draws lines and arrows with negative extents but keeps other items at a positive size", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    expect(board.createCanvasItem(project.id, { kind: "shape", shape: "arrow", x: 50, y: 50, w: -120, h: 40 })).toMatchObject({
      w: -120,
      h: 40,
    });
    expect(() => board.createCanvasItem(project.id, { kind: "shape", shape: "rect", x: 0, y: 0, w: -10, h: 40 })).toThrow("too small");
    board.db.close();
  });

  it("rejects invalid kinds, shapes, colors and coordinates before anything is written", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    expect(() => board.createCanvasItem(project.id, { kind: "video" as never, x: 0, y: 0, w: 10, h: 10 })).toThrow("kind");
    expect(() => board.createCanvasItem(project.id, { kind: "shape", shape: "star" as never, x: 0, y: 0, w: 10, h: 10 })).toThrow("shape");
    expect(() => board.createCanvasItem(project.id, { kind: "sticky", x: 0, y: 0, w: 10, h: 10, color: "red" })).toThrow("color");
    expect(() => board.createCanvasItem(project.id, { kind: "sticky", x: Number.NaN, y: 0, w: 10, h: 10 })).toThrow("position");
    expect(() => board.createCanvasItem(project.id, { kind: "text", x: 0, y: 0, w: 10, h: 10, text: "x".repeat(5001) })).toThrow("5000");
    expect(board.listCanvas(project.id)).toHaveLength(0);
    board.db.close();
  });

  it("accepts images only as bounded PNG, JPEG, WebP or GIF data", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    expect(board.createCanvasItem(project.id, { kind: "image", x: 0, y: 0, w: 320, h: 200, src: PNG }).src).toBe(PNG);
    expect(() =>
      board.createCanvasItem(project.id, { kind: "image", x: 0, y: 0, w: 320, h: 200, src: "data:image/svg+xml;base64,PHN2Zy8+" }),
    ).toThrow("PNG");
    expect(() =>
      board.createCanvasItem(project.id, {
        kind: "image",
        x: 0,
        y: 0,
        w: 320,
        h: 200,
        src: `data:image/png;base64,${"A".repeat(2_000_001)}`,
      }),
    ).toThrow("1.5 MB");
    board.db.close();
  });

  it("references tasks inside the same project and keeps the reference when the task changes", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const other = board.createProject("Other");
    const task = board.createTask(project.id, { title: "Design the hero", status: "ready" });
    const foreign = board.createTask(other.id, { title: "Elsewhere", status: "ready" });
    const card = board.createCanvasItem(project.id, { kind: "task", taskId: task.id, x: 80, y: 90, w: 260, h: 120 });
    expect(() => board.createCanvasItem(project.id, { kind: "task", taskId: foreign.id, x: 0, y: 0, w: 260, h: 120 })).toThrow(
      "Task reference not found",
    );
    board.move(project.id, task.id, "done");
    expect(board.listCanvas(project.id).find((item) => item.id === card.id)).toMatchObject({ taskId: task.id, kind: "task" });
    board.db.close();
  });

  it("removes a task card from the canvas when its task is deleted", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Temporary", status: "ready" });
    board.createCanvasItem(project.id, { kind: "task", taskId: task.id, x: 0, y: 0, w: 260, h: 120 });
    board.deleteTask(project.id, task.id);
    expect(board.listCanvas(project.id)).toHaveLength(0);
    board.db.close();
  });

  it("migrates earlier sticky notes and task placements into canvas items and drops the old tables", () => {
    const path = join(tmpdir(), `taskazi-canvas-legacy-${Date.now()}.sqlite`);
    const board = new Board(path);
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Legacy card", status: "ready" });
    board.db.close();

    const legacy = new DatabaseSync(path);
    legacy.exec(`CREATE TABLE sticky_notes(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,body TEXT NOT NULL,x REAL NOT NULL,y REAL NOT NULL);
      CREATE TABLE canvas_placements(id TEXT PRIMARY KEY,project_id TEXT NOT NULL,task_id TEXT NOT NULL,x REAL NOT NULL,y REAL NOT NULL,UNIQUE(project_id,task_id));
      INSERT INTO sticky_notes VALUES('n_legacy','${project.id}','Old sticky',40,60);
      INSERT INTO canvas_placements VALUES('c_legacy','${project.id}','${task.id}',300,60);`);
    legacy.close();

    const migrated = new Board(path);
    expect(migrated.listCanvas(project.id).map((item) => [item.id, item.kind, item.text, item.taskId])).toEqual([
      ["n_legacy", "sticky", "Old sticky", null],
      ["c_legacy", "task", "", task.id],
    ]);
    expect(migrated.db.prepare("SELECT name FROM sqlite_master WHERE name IN ('sticky_notes','canvas_placements')").all()).toEqual([]);
    migrated.db.close();
    rmSync(path, { force: true });
  });
});

describe("whiteboard fills and rich text", () => {
  it("stores a fill colour on rectangles and ellipses and ignores it elsewhere", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    expect(
      board.createCanvasItem(project.id, { kind: "shape", shape: "rect", x: 0, y: 0, w: 100, h: 80, color: "#202820", fill: "#fff1a8" })
        .fill,
    ).toBe("#fff1a8");
    expect(
      board.createCanvasItem(project.id, { kind: "shape", shape: "arrow", x: 0, y: 0, w: 100, h: 0, color: "#202820", fill: "#fff1a8" })
        .fill,
    ).toBeNull();
    expect(() => board.createCanvasItem(project.id, { kind: "shape", shape: "ellipse", x: 0, y: 0, w: 100, h: 80, fill: "blue" })).toThrow(
      "fill colour",
    );
    board.db.close();
  });

  it("saves text with formatting cleaned, so scripts never reach storage", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const item = board.createCanvasItem(project.id, {
      kind: "text",
      x: 0,
      y: 0,
      w: 200,
      h: 40,
      text: "<b>Hi</b><script>x</script> <img src=x onerror=1>",
    });
    expect(item.text).toBe("<b>Hi</b>x ");
    board.db.close();
  });

  it("adds the fill column to a database created before fills existed", () => {
    const path = join(tmpdir(), `taskazi-canvas-fill-${Date.now()}.sqlite`);
    const board = new Board(path);
    const project = board.projects[0];
    board.db.exec(
      "DROP TABLE canvas_items; CREATE TABLE canvas_items(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, kind TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL NOT NULL, z INTEGER NOT NULL, text TEXT NOT NULL DEFAULT '', color TEXT, shape TEXT, src TEXT, task_id TEXT)",
    );
    board.db.close();
    const upgraded = new Board(path);
    const created = upgraded.createCanvasItem(upgraded.projects[0].id, {
      kind: "shape",
      shape: "rect",
      x: 0,
      y: 0,
      w: 50,
      h: 50,
      fill: "#d9ecff",
    });
    expect(created.fill).toBe("#d9ecff");
    upgraded.db.close();
    rmSync(path, { force: true });
    void project;
  });
});

describe("sticky colours, rotation and end points", () => {
  it("lets sticky notes use only the preset colours", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    expect(board.createCanvasItem(project.id, { kind: "sticky", x: 0, y: 0, w: 200, h: 160, color: "#D9ECFF" }).color).toBe("#D9ECFF");
    expect(() => board.createCanvasItem(project.id, { kind: "sticky", x: 0, y: 0, w: 200, h: 160, color: "#123456" })).toThrow(
      "preset colours",
    );
    board.db.close();
  });

  it("stores rotation for shapes and keeps it in the range [-180, 180)", () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const shape = board.createCanvasItem(project.id, { kind: "shape", shape: "rect", x: 0, y: 0, w: 100, h: 80, rotation: 450 });
    expect(shape.rotation).toBe(90);
    expect(board.updateCanvasItem(project.id, shape.id, { rotation: -190 }).rotation).toBe(170);
    expect(board.createCanvasItem(project.id, { kind: "shape", shape: "arrow", x: 0, y: 0, w: 100, h: 0, rotation: 45 }).rotation).toBe(0);
    board.db.close();
  });
});

describe("image descriptions", () => {
  it("stores a trimmed description on an image, keeps it across reopen, and changes it with an update", () => {
    const path = join(tmpdir(), `taskazi-canvas-alt-${Date.now()}.sqlite`);
    const board = new Board(path);
    const project = board.projects[0];
    const image = board.createCanvasItem(project.id, { kind: "image", src: PNG, x: 0, y: 0, w: 200, h: 120, alt: "  Pricing chart  " });
    expect(image.alt).toBe("Pricing chart");
    board.db.close();

    const reopened = new Board(path);
    expect(reopened.listCanvas(project.id).find((item) => item.id === image.id)?.alt).toBe("Pricing chart");
    const cleared = reopened.updateCanvasItem(project.id, image.id, { alt: "   " });
    expect(cleared.alt).toBeNull();
    reopened.db.close();
    rmSync(path, { force: true });
  });

  it("refuses a description longer than 300 characters and ignores one on other kinds", () => {
    const path = join(tmpdir(), `taskazi-canvas-alt-limit-${Date.now()}.sqlite`);
    const board = new Board(path);
    const project = board.projects[0];
    expect(() => board.createCanvasItem(project.id, { kind: "image", src: PNG, x: 0, y: 0, w: 200, h: 120, alt: "x".repeat(301) })).toThrow(
      "300 characters",
    );
    const note = board.createCanvasItem(project.id, { kind: "sticky", x: 0, y: 0, w: 200, h: 160, text: "Idea", alt: "Not an image" });
    expect(note.alt).toBeNull();
    board.db.close();
    rmSync(path, { force: true });
  });

  it("adds the column to a database saved before it existed", () => {
    const path = join(tmpdir(), `taskazi-canvas-old-${Date.now()}.sqlite`);
    const old = new DatabaseSync(path);
    old.exec(`CREATE TABLE canvas_items(id TEXT PRIMARY KEY, project_id TEXT NOT NULL, kind TEXT NOT NULL,
      x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL NOT NULL, z INTEGER NOT NULL,
      text TEXT NOT NULL DEFAULT '', color TEXT, shape TEXT, src TEXT, task_id TEXT)`);
    old.prepare("INSERT INTO canvas_items(id,project_id,kind,x,y,w,h,z,text) VALUES('cv_old','p','sticky',0,0,200,160,1,'Old note')").run();
    old.close();

    const board = new Board(path);
    expect(board.db.prepare("SELECT alt FROM canvas_items WHERE id='cv_old'").get()).toEqual({ alt: null });
    const image = board.createCanvasItem(board.projects[0].id, { kind: "image", src: PNG, x: 0, y: 0, w: 200, h: 120, alt: "Launch plan" });
    expect(image.alt).toBe("Launch plan");
    board.db.close();
    rmSync(path, { force: true });
  });
});
