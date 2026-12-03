import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Board } from "../src/board.js";

function reopenWithStoredChecklist(items: unknown) {
  const dir = mkdtempSync(join(tmpdir(), "taskazi-checklist-"));
  const path = join(dir, "taskazi.sqlite");
  const first = new Board(path);
  const project = first.projects[0];
  const task = first.createTask(project.id, { title: "Old card", status: "ready" });
  first.db.prepare("UPDATE tasks SET checklist_json=? WHERE id=?").run(JSON.stringify(items), task.id);
  first.db.close();
  return { dir, path, project, task };
}

describe("stored checklists", () => {
  it("loads a card whose stored checklist has more items than a new one may have", () => {
    const items = Array.from({ length: 101 }, (_, index) => ({ id: `ci_${index}`, text: `Item ${index}`, state: "todo" as const }));
    const { dir, path, project, task } = reopenWithStoredChecklist(items);
    try {
      const reopened = new Board(path);
      expect(reopened.getTask(project.id, task.id).checklist).toHaveLength(101);

      expect(reopened.edit(project.id, task.id, { title: "Renamed" }).title).toBe("Renamed");

      expect(() => reopened.edit(project.id, task.id, { checklist: items })).toThrow("Invalid checklist");
      reopened.db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("loads a card whose stored checklist item is longer than a new one may be", () => {
    const items = [{ id: "ci_long", text: "x".repeat(1001), state: "todo" }];
    const { dir, path, project, task } = reopenWithStoredChecklist(items);
    try {
      const reopened = new Board(path);
      expect(reopened.getTask(project.id, task.id).checklist[0].text).toHaveLength(1001);
      reopened.db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
