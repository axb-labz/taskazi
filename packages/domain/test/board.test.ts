import { tmpdir } from "node:os";
import { describe, it, expect } from "vitest";
import { Board } from "../src/board.js";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
describe("project-scoped board claims", () => {
  it("accepts leap day and rejects impossible calendar dates on create and edit", () => {
    const b = new Board(":memory:"),
      p = b.projects[0];
    const leap = b.createTask(p.id, { title: "Leap", dueDate: "2024-02-29" });
    expect(leap.dueDate).toBe("2024-02-29");
    for (const dueDate of ["2026-99-99", "2025-02-29", "2026-04-31", "2026-13-01", "2026-00-10"])
      expect(() => b.createTask(p.id, { title: "Invalid", dueDate })).toThrow("Invalid due date");
    expect(() => b.edit(p.id, leap.id, { dueDate: "2025-02-29" })).toThrow("Invalid due date");
    expect(b.getTask(p.id, leap.id).dueDate).toBe("2024-02-29");
    b.db.close();
  });
  it("rejects blank project names", () => {
    const b = new Board(":memory:");
    expect(() => b.createProject("  ")).toThrow("Project name is required");
    b.db.close();
  });
  it("persists validated task metadata and supports deterministic query filters", () => {
    const b = new Board(":memory:");
    const p = b.projects[0];
    const t = b.createTask(p.id, {
      title: "Prepare launch",
      priority: "high",
      dueDate: "2026-12-31",
      labels: ["release"],
      checklist: ["Review copy"],
    });
    expect(b.search(p.id, { query: "launch", priority: "high", label: "release" }).map((x) => x.id)).toEqual([t.id]);
    expect(b.edit(p.id, t.id, { checklist: ["Review copy", "Ship"] }).checklist.map((x) => x.text)).toEqual(["Review copy", "Ship"]);
    b.db.close();
  });
  it("persists structured description through task edits and database reopen", () => {
    const path = join(tmpdir(), `taskazi-description-${Date.now()}.sqlite`);
    let b = new Board(path);
    const p = b.projects[0],
      t = b.createTask(p.id, { title: "Rich task" });
    b.edit(p.id, t.id, { description: [{ type: "paragraph", children: [{ text: "Important context" }] }] });
    expect(b.getTask(p.id, t.id).description).toEqual([{ type: "paragraph", children: [{ text: "Important context" }] }]);
    b.db.close();
    b = new Board(path);
    expect(b.getTask(p.id, t.id).description).toEqual([{ type: "paragraph", children: [{ text: "Important context" }] }]);
    b.db.close();
  });
  it("rejects unsafe or malformed rich descriptions on create and edit", () => {
    const b = new Board(":memory:"),
      p = b.projects[0];
    expect(() => b.createTask(p.id, { title: "Unsafe", description: [{ type: "script", children: [{ text: "bad" }] }] as never })).toThrow(
      "Invalid description",
    );
    const t = b.createTask(p.id, { title: "Safe" });
    expect(() =>
      b.edit(p.id, t.id, { description: [{ type: "link", url: "javascript:alert(1)", children: [{ text: "x" }] }] as never }),
    ).toThrow("Invalid description");
    expect(() => b.edit(p.id, t.id, { description: [{ type: "paragraph", children: [{ text: 23 as never }] }] })).toThrow(
      "Invalid description",
    );
    b.db.close();
  });
  it("creates normalized durable tables for projects, tasks and activity", () => {
    const b = new Board(":memory:");
    const tables = (b.db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((x) => x.name);
    expect(tables).toEqual(expect.arrayContaining(["projects", "tasks", "activity", "schema_migrations"]));
    b.db.close();
  });
  it("creates independent projects and retains them after reopening a disposable database", () => {
    const path = join(tmpdir(), "taskazi-projects-54fbc7da-9de7-404b-a524-1dcba032979d.sqlite");
    const b = new Board(path);
    const alpha = b.createProject("Alpha"),
      beta = b.createProject("Beta");
    const a = b.createTask(alpha.id, { title: "Alpha-only" }),
      bb = b.createTask(beta.id, { title: "Beta-only" });
    expect(b.list(alpha.id).map((x) => x.id)).toEqual([a.id]);
    expect(b.list(beta.id).map((x) => x.id)).toEqual([bb.id]);
    b.db.close();
    const reopened = new Board(path);
    expect(reopened.projects.map((x) => x.name)).toEqual(expect.arrayContaining(["Alpha", "Beta"]));
    expect(reopened.list(alpha.id).map((x) => x.title)).toEqual(["Alpha-only"]);
    expect(reopened.list(beta.id).map((x) => x.title)).toEqual(["Beta-only"]);
    reopened.db.close();
  });
  it("starts work on a card, and releasing it returns the card to Ready, for anyone", () => {
    const b = new Board(":memory:");
    const p = b.createProject("A");
    const t = b.createTask(p.id, { title: "Do work", status: "ready" });
    b.claim(p.id, t.id, "agent:One");
    expect(b.getTask(p.id, t.id).status).toBe("in_progress");
    expect(b.getTask(p.id, t.id).events.find((event) => event.kind === "claimed")?.actor).toBe("agent:One");
    b.release(p.id, t.id, "agent:Two");
    expect(b.getTask(p.id, t.id).status).toBe("ready");
    b.db.close();
  });
  it("keeps blocked work out of Ready, and a cleared block makes it ready to start again", () => {
    const b = new Board(":memory:"),
      p = b.createProject("A"),
      t = b.createTask(p.id, { title: "Task", status: "ready" });
    b.claim(p.id, t.id, "agent");
    b.block(p.id, t.id, "Need owner input", "agent");
    expect(b.listReady(p.id)).toHaveLength(0);
    b.clearBlock(p.id, t.id, "agent");
    b.claim(p.id, t.id, "agent");
    expect(b.markDone(p.id, t.id).status).toBe("done");
    b.db.close();
  });
  it("persists cards and their started work across database reopen", () => {
    const path = join(tmpdir(), `taskazi-test-${Date.now()}.sqlite`);
    const a = new Board(path),
      p = a.projects[0],
      t = a.createTask(p.id, { title: "Persist", status: "ready" });
    a.claim(p.id, t.id, "agent");
    a.db.close();
    const reopened = new Board(path);
    expect(reopened.getTask(p.id, t.id).status).toBe("in_progress");
    reopened.update(p.id, t.id, "survived", "agent");
    expect(reopened.getTask(p.id, t.id).events.at(-1)?.text).toBe("survived");
    reopened.db.close();
  });
  it("migrates a legacy JSON snapshot into normalized rows on first open", () => {
    const base = tmpdir();
    mkdirSync(base, { recursive: true });
    const dir = mkdtempSync(join(base, "taskazi-legacy-")),
      path = join(dir, "legacy.sqlite");
    const old = new DatabaseSync(path);
    old.exec("CREATE TABLE state (id INTEGER PRIMARY KEY,payload TEXT NOT NULL)");
    const payload = {
      projects: [{ id: "p_legacy", name: "Legacy" }],
      tasks: [
        {
          id: "t_legacy",
          projectId: "p_legacy",
          title: "Old item",
          brief: "Imported",
          status: "ready",
          position: 0,
          events: [{ actor: "human", kind: "created", text: "Before migration", at: "2026-01-01T00:00:00.000Z" }],
        },
      ],
    };
    old.prepare("INSERT INTO state(id,payload) VALUES(1,?)").run(JSON.stringify(payload));
    old.close();
    const migrated = new Board(path);
    expect(migrated.getTask("p_legacy", "t_legacy").title).toBe("Old item");
    expect(migrated.getTask("p_legacy", "t_legacy").events[0].text).toBe("Before migration");
    expect(migrated.db.prepare("SELECT version FROM schema_migrations").get()).toEqual({ version: 1 });
    expect(migrated.db.prepare("SELECT COUNT(*) AS n FROM tasks").get()).toEqual({ n: 1 });
    migrated.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  it("allows human task edits and explicit ordering changes while preserving history", () => {
    const b = new Board(":memory:"),
      p = b.createProject("A"),
      t = b.createTask(p.id, { title: "Old" });
    b.edit(p.id, t.id, { title: "Updated", brief: "Context" });
    expect(b.getTask(p.id, t.id).title).toBe("Updated");
    b.move(p.id, t.id, "ready");
    expect(b.getTask(p.id, t.id).status).toBe("ready");
    expect(b.getTask(p.id, t.id).events.at(-1)?.kind).toBe("moved");
  });
  it("assigns unique deterministic destination positions for all status transitions and persists order", () => {
    const path = join(tmpdir(), `taskazi-order-${Date.now()}.sqlite`);
    let b = new Board(path);
    const p = b.projects[0];
    b.createTask(p.id, { title: "Ready A", status: "ready" });
    const inbox = b.createTask(p.id, { title: "Inbox", status: "inbox" }),
      claimed = b.createTask(p.id, { title: "Claimed", status: "ready" }),
      blocked = b.createTask(p.id, { title: "Blocked", status: "ready" }),
      secondClaim = b.createTask(p.id, { title: "Second claim", status: "ready" });
    b.claim(p.id, claimed.id, "agent");
    b.claim(p.id, secondClaim.id, "agent");
    expect([b.getTask(p.id, claimed.id).position, b.getTask(p.id, secondClaim.id).position]).toEqual([0, 1]);
    b.release(p.id, claimed.id);
    b.release(p.id, secondClaim.id);
    b.move(p.id, inbox.id, "ready");
    b.claim(p.id, claimed.id, "agent");
    b.release(p.id, claimed.id);
    b.claim(p.id, blocked.id, "agent");
    b.block(p.id, blocked.id, "wait", "agent");
    b.clearBlock(p.id, blocked.id);
    const assertUnique = () => {
      for (const status of ["ready", "inbox"]) {
        const rows = b.list(p.id).filter((t) => t.status === status);
        expect(rows.map((t) => t.position)).toEqual([...new Set(rows.map((t) => t.position))]);
        expect(rows.map((t) => t.id)).toEqual(
          rows
            .map((t) => t.id)
            .slice()
            .sort((x, y) => b.getTask(p.id, x).position - b.getTask(p.id, y).position),
        );
      }
    };
    assertUnique();
    const expected = b
      .list(p.id)
      .filter((t) => t.status === "ready")
      .map((t) => t.id);
    b.db.close();
    b = new Board(path);
    expect(
      b
        .list(p.id)
        .filter((t) => t.status === "ready")
        .map((t) => t.id),
    ).toEqual(expected);
    assertUnique();
    b.db.close();
  });
  it("reorders only a complete same-column task list", () => {
    const b = new Board(":memory:"),
      p = b.createProject("A"),
      a = b.createTask(p.id, { title: "A", status: "ready" }),
      c = b.createTask(p.id, { title: "C", status: "ready" });
    b.reorder(p.id, "ready", [c.id, a.id]);
    expect(
      b
        .list(p.id)
        .filter((t) => t.status === "ready")
        .map((t) => t.id),
    ).toEqual([c.id, a.id]);
    expect(() => b.reorder(p.id, "ready", [a.id])).toThrow();
  });
});
