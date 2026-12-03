import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Board } from "../src/board.js";

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, canonical(item)]),
    );
  }
  return value;
}

const shape = (value: unknown) =>
  JSON.stringify(
    canonical(
      (value as Record<string, unknown>[]).map((task) => ({
        ...task,
        description: (task.description as unknown[])?.length ? task.description : undefined,
      })),
    ),
  );

describe("saving only what changed", () => {
  it("reopens to exactly the board that was in memory, after a mixed run of changes", () => {
    const folder = mkdtempSync(join(tmpdir(), "taskazi-incremental-"));
    const path = join(folder, "board.sqlite");
    try {
      const store = new Board(path);
      const project = store.projects[0];
      const extra = store.createProject("Second");
      const a = store.createTask(project.id, { title: "A", status: "ready" }, "agent:Claude Code");
      const b = store.createTask(project.id, { title: "B" });
      const c = store.createTask(extra.id, { title: "C", status: "ready" });
      store.claim(project.id, a.id, "agent:Claude Code");
      store.update(project.id, a.id, "halfway", "agent:Claude Code");
      store.edit(project.id, b.id, { title: "B renamed", dueDate: "2026-12-01" });
      store.setBlocker(project.id, b.id, "waiting");
      store.clearBlock(project.id, b.id);
      store.reorder(
        project.id,
        "ready",
        store
          .list(project.id)
          .filter((t) => t.status === "ready")
          .map((t) => t.id)
          .reverse(),
      );
      store.createTask(project.id, { title: "Plan one" }, "agent:Codex");
      store.createTask(project.id, { title: "Plan two" }, "agent:Codex");
      store.deleteTask(project.id, b.id);
      store.createCanvasItem(project.id, { kind: "sticky", x: 0, y: 0, w: 100, h: 100, text: "Note" });
      store.deleteProject(extra.id);
      store.submit(project.id, a.id, { summary: "ok" }, "agent:Claude Code");
      const before = shape(store.list(project.id));
      store.db.close();

      const reopened = new Board(path);
      expect(shape(reopened.list(project.id))).toBe(before);
      expect(reopened.projects.map((p) => p.id)).toEqual([project.id]);
      expect(reopened.tasks.some((t) => t.id === c.id)).toBe(false);
      reopened.db.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it("keeps the database in write-ahead logging mode, so the page can read while an agent writes", () => {
    const folder = mkdtempSync(join(tmpdir(), "taskazi-wal-"));
    const path = join(folder, "board.sqlite");
    try {
      const store = new Board(path);
      const mode = store.db.prepare("PRAGMA journal_mode").get() as { journal_mode: string };
      expect(mode.journal_mode).toBe("wal");
      store.db.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});

describe("a commit that fails", () => {
  it("leaves this instance on the version the database still has, so the next change is not refused for no reason", () => {
    const folder = mkdtempSync(join(tmpdir(), "taskazi-commit-"));
    const path = join(folder, "board.sqlite");
    try {
      const store = new Board(path);
      const project = store.projects[0];
      const before = (store as unknown as { version: number }).version;
      const commit = store.db.exec.bind(store.db);
      let failNext = true;
      store.db.exec = (sql: string) => {
        if (sql === "COMMIT" && failNext) {
          failNext = false;
          throw Error("disk full");
        }
        return commit(sql);
      };
      expect(() => store.createTask(project.id, { title: "Lost to a failed commit" })).toThrow("disk full");

      expect((store as unknown as { version: number }).version).toBe(before);
      expect(store.list(project.id).map((task) => task.title)).not.toContain("Lost to a failed commit");
      store.createTask(project.id, { title: "After the failure" });
      expect(store.list(project.id).map((task) => task.title)).toContain("After the failure");
      store.db.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
