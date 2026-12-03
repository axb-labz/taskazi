import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Board } from "../src/board.js";

describe("loading a card's history", () => {
  it("keeps every entry of a long history, in the order it was written", () => {
    const dir = mkdtempSync(join(tmpdir(), "taskazi-history-"));
    const path = join(dir, "taskazi.sqlite");
    try {
      const first = new Board(path);
      const project = first.projects[0];
      const task = first.createTask(project.id, { title: "Long history", status: "ready" });
      const addNote = first.db.prepare("INSERT INTO activity (task_id, actor, kind, text, at) VALUES (?, ?, ?, ?, ?)");
      first.db.exec("BEGIN");
      for (let index = 0; index < 2000; index++) {
        addNote.run(task.id, "human", "note", `Note ${index}`, new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString());
      }
      first.db.exec("COMMIT");
      first.db.close();

      const reopened = new Board(path);
      const notes = reopened
        .getTask(project.id, task.id)
        .events.filter((event) => event.kind === "note")
        .map((event) => event.text);
      expect(notes).toHaveLength(2000);
      expect(notes[0]).toBe("Note 0");
      expect(notes.at(-1)).toBe("Note 1999");
      reopened.db.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
