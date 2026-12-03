import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { openDatabase, ensureSchema, importedBefore, legacySnapshot } from "./schema.js";
import { bumpVersion, emptyPersisted, loadBoard, readVersion, signatures, writeChanges, type Persisted } from "./persistence.js";
import { sanitizeText } from "./sanitize.js";
import { colourOrDefault, normalizeChecklist, storedDescription, taskFromRow } from "./task-shape.js";
import { normalizeProjectDescription } from "./input.js";
import { NotFoundError } from "./errors.js";

import type { Project, Task } from "./types.js";

export class StaleBoardError extends Error {}

export abstract class BoardStore {
  projects: Project[] = [];
  tasks: Task[] = [];
  db: DatabaseSync;

  protected touched = new Set<string>();
  protected removed = new Set<string>();

  protected version = 0;
  protected persisted: Persisted = emptyPersisted();

  constructor(path = process.env.TASKAZI_DB) {
    if (!path) throw Error("TASKAZI_DB must be explicitly configured");
    this.db = openDatabase(path);

    this.db.exec("BEGIN IMMEDIATE");
    try {
      ensureSchema(this.db);
      if (!importedBefore(this.db)) {
        const legacy = legacySnapshot(this.db);
        if (legacy) {
          const board = {
            projects: ((legacy.projects ?? []) as Project[]).map((project) => ({
              ...project,
              description: project.description ?? "",
            })),
            tasks: ((legacy.tasks ?? []) as Partial<Task>[]).map(
              (task) =>
                ({
                  priority: "normal",
                  labels: [],
                  events: [],
                  ...task,
                  color: colourOrDefault(task.color),
                  checklist: normalizeChecklist(task.checklist ?? []),
                  description: storedDescription(task.description ?? []),
                }) as Task,
            ),
          };
          if (board.projects.length || board.tasks.length)
            writeChanges(this.db, { projects: board.projects, tasks: board.tasks, removed: [] }, emptyPersisted());
        }
        this.db.prepare("INSERT INTO schema_migrations(version,applied_at) VALUES(1,?)").run(new Date().toISOString());
        bumpVersion(this.db, readVersion(this.db));
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
    this.reload();
    if (!this.projects.length) this.createProject("My Taskazi board");
  }

  reload() {
    this.db.exec("BEGIN");
    try {
      const loaded = loadBoard(this.db, (row) => taskFromRow(row));
      this.projects = loaded.projects;
      this.tasks = loaded.tasks;
      this.touched.clear();
      this.removed.clear();
      this.version = readVersion(this.db);
      this.persisted = signatures(loaded);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  protected save() {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      if (readVersion(this.db) !== this.version) throw new StaleBoardError("The board was changed by another process");
      const pending = {
        projects: this.projects,
        tasks: this.tasks.filter((task) => this.touched.has(task.id)),
        removed: [...this.removed],
      };
      const next = writeChanges(this.db, pending, this.persisted);
      const version = bumpVersion(this.db, this.version);
      this.db.exec("COMMIT");

      this.version = version;
      this.persisted = next;
      this.touched.clear();
      this.removed.clear();
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  createProject(name: string, description?: unknown) {
    const normalized = name.trim();
    if (!normalized || normalized.length > 80) throw Error("Project name is required");
    const project: Project = {
      id: `p_${randomUUID().slice(0, 8)}`,
      name: normalized,
      description: normalizeProjectDescription(description),
    };
    this.projects.push(project);
    this.save();
    return project;
  }
  project(id: string) {
    const project = this.projects.find((item) => item.id === id);
    if (!project) throw new NotFoundError("Project not found");
    return project;
  }

  protected record(task: Task, actor: string, kind: string, text: string) {
    task.events.push({ actor, kind, text: sanitizeText(text), at: new Date().toISOString() });
  }

  protected event(task: Task, actor: string, kind: string, text: string) {
    this.record(task, actor, kind, text);
    this.save();
  }

  protected withVersion<T>(change: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      if (readVersion(this.db) !== this.version) throw new StaleBoardError("The board was changed by another process");
      const result = change();
      const version = bumpVersion(this.db, this.version);
      this.db.exec("COMMIT");
      this.version = version;
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
