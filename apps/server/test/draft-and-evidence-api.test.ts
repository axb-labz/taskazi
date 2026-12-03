import { describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { Board } from "../../../packages/domain/src/board.js";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

describe("evidence API routes", () => {
  it("redacts extensionless absolute directories from production-route persistence and reopened readback", async () => {
    const dir = mkdtempSync(join(tmpdir(), "taskazi-path-redaction-"));
    const dbPath = join(dir, "isolated.sqlite");
    const unix = "/home/user/Private Project/workspace";
    const windows = "C:\\Users\\Jane Doe\\Private Workspace";
    const board = new Board(dbPath);
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Path redaction route", status: "ready" });
    board.claim(project.id, task.id, "agent");
    const server = app(board);
    const key = `TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`;
    process.env[key] = "path-test-token";
    try {
      const auth = { authorization: "Bearer path-test-token" };
      const progress = await server.inject({
        method: "POST",
        url: `/api/agent/${project.id}/tasks/${task.id}/update`,
        headers: auth,
        payload: { text: `Routine checkpoint ${unix}; branch feature/foo` },
      });
      expect(progress.statusCode).toBe(200);
      const blocked = await server.inject({
        method: "POST",
        url: `/api/agent/${project.id}/tasks/${task.id}/block`,
        headers: auth,
        payload: { reason: `Waiting on ${windows}` },
      });
      expect(blocked.statusCode).toBe(200);
      const task2 = board.createTask(project.id, { title: "Evidence path redaction", status: "ready" });
      board.claim(project.id, task2.id, "agent");
      const submitted = await server.inject({
        method: "POST",
        url: `/api/agent/${project.id}/tasks/${task2.id}/submit`,
        headers: auth,
        payload: {
          evidence: {
            summary: unix,
            branch: "feature/foo",
            tests: { status: "passed", details: `${windows}; password=hidden123; ordinary detail` },
            reference: unix,
          },
        },
      });
      expect(submitted.statusCode).toBe(200);
      await server.close();
      board.db.close();
      const reopened = new Board(dbPath);
      try {
        const persisted = JSON.stringify({
          rows: reopened.db.prepare("SELECT blocker,evidence_json FROM tasks").all(),
          activity: reopened.db.prepare("SELECT text FROM activity").all(),
          api: reopened.tasks,
          snapshot: reopened.db.prepare("SELECT payload FROM state").get(),
        });
        expect(persisted).not.toContain(unix);
        expect(persisted).not.toContain(windows);
        expect(persisted).not.toContain("hidden123");
        expect(persisted).toContain("Routine checkpoint");
        expect(persisted).toContain("feature/foo");
        expect(persisted).toContain("ordinary detail");
      } finally {
        reopened.db.close();
      }
    } finally {
      delete process.env[key];
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("persists sanitized submitted evidence from the production agent submit route", async () => {
    const board = new Board(":memory:");
    const project = board.projects[0];
    const task = board.createTask(project.id, { title: "Evidence flow", status: "ready" });
    board.claim(project.id, task.id, "agent");
    const server = app(board);
    const key = `TASKAZI_AGENT_${project.id.toUpperCase()}_TOKEN`;
    process.env[key] = "agent-submit-test-token";
    try {
      const submitted = await server.inject({
        method: "POST",
        url: `/api/agent/${project.id}/tasks/${task.id}/submit`,
        headers: { authorization: "Bearer agent-submit-test-token" },
        payload: {
          evidence: {
            summary: "Ready /home/user/My Project/token.txt",
            branch: "feature/visible-proof",
            tests: { status: "failed", details: "api_key=supersecret123; test detail stays" },
          },
        },
      });
      expect(submitted.statusCode).toBe(200);
      const persisted = board.db.prepare("SELECT evidence_json FROM tasks WHERE id=?").get(task.id) as { evidence_json: string };
      expect(persisted.evidence_json).not.toContain("/home/user/My Project");
      expect(persisted.evidence_json).not.toContain("supersecret123");
      expect(JSON.parse(persisted.evidence_json)).toMatchObject({
        branch: "feature/visible-proof",
        tests: { status: "failed", details: expect.stringContaining("test detail stays") },
      });
    } finally {
      await server.close();
      board.db.close();
      delete process.env[key];
    }
  });
});
