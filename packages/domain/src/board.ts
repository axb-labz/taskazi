export type { Status, ChecklistState, ChecklistItem, ChecklistInput, DescriptionNode, Task, ActivityEvent } from "./types.js";
export type { AgentKey, CanvasHistoryEntry, Project } from "./types.js";
import type { CanvasHistoryEntry } from "./types.js";
import {
  listCanvasItems,
  createCanvasItem,
  updateCanvasItem,
  deleteCanvasItem,
  deleteCanvasItemsForProject,
  getCanvasItem,
  describeCanvasChange,
  describeCanvasCreated,
  describeCanvasDeleted,
  type CanvasItemInput,
} from "./canvas.js";
import { randomUUID } from "node:crypto";
import { readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inspectBackup, removeCopy, stageCopy } from "./backup.js";
import { rejectUnknown, requireText } from "./input.js";
import { normalizeProjectDescription } from "./input.js";
import { planImport } from "./backup-import.js";

import { StaleBoardError } from "./board-store.js";
import { type NewTaskInput } from "./board-tasks.js";
import { AgentBoard } from "./board-agents.js";

export type { NewTaskInput };

export class Board extends AgentBoard {
  protected canvasTaskExists(projectId: string) {
    return (taskId: string) => this.tasks.some((task) => task.id === taskId && task.projectId === projectId);
  }
  listCanvas(projectId: string) {
    this.project(projectId);
    return listCanvasItems(this.db, projectId);
  }
  createCanvasItem(projectId: string, input: CanvasItemInput, actor = "human") {
    this.project(projectId);
    return this.withVersion(() => {
      const item = createCanvasItem(this.db, projectId, input, this.canvasTaskExists(projectId));
      this.logCanvas(projectId, item.id, actor, "created", describeCanvasCreated(item));
      return item;
    });
  }
  updateCanvasItem(projectId: string, id: string, patch: Partial<CanvasItemInput>, actor = "human") {
    this.project(projectId);
    return this.withVersion(() => {
      const before = getCanvasItem(this.db, projectId, id);
      const after = updateCanvasItem(this.db, projectId, id, patch, this.canvasTaskExists(projectId));
      const change = describeCanvasChange(before, after);
      if (change) this.logCanvas(projectId, id, actor, "changed", change);
      return after;
    });
  }
  deleteCanvasItem(projectId: string, id: string, actor = "human") {
    this.project(projectId);
    return this.withVersion(() => {
      const before = getCanvasItem(this.db, projectId, id);
      const result = deleteCanvasItem(this.db, projectId, id);
      this.logCanvas(projectId, id, actor, "deleted", describeCanvasDeleted(before));
      return result;
    });
  }

  listCanvasHistory(projectId: string, limit = 200): CanvasHistoryEntry[] {
    this.project(projectId);
    return (
      this.db
        .prepare("SELECT actor, kind, text, at FROM canvas_log WHERE project_id=? ORDER BY id DESC LIMIT ?")
        .all(projectId, limit) as Record<string, string>[]
    ).map((row) => ({ at: row.at, actor: row.actor, kind: row.kind, text: row.text }));
  }
  protected logCanvas(projectId: string, itemId: string, actor: string, kind: string, text: string) {
    this.db
      .prepare("INSERT INTO canvas_log(project_id,item_id,actor,kind,text,at) VALUES(?,?,?,?,?,?)")
      .run(projectId, itemId, actor, kind, text, new Date().toISOString());
  }

  editProject(projectId: string, data: { name?: unknown; description?: unknown }) {
    rejectUnknown(data, ["name", "description"]);
    const project = this.project(projectId);
    const name = data.name === undefined ? project.name : requireText(data.name, "Project name", 80);
    const description = data.description === undefined ? project.description : normalizeProjectDescription(data.description);
    project.name = name;
    project.description = description;
    this.save();
    return project;
  }

  renameProject(projectId: string, name: string) {
    const project = this.project(projectId);
    const normalized = typeof name === "string" ? name.trim() : "";
    if (!normalized || normalized.length > 80) throw Error("Project name is required");
    project.name = normalized;
    this.save();
    return project;
  }
  setProjectDescription(projectId: string, description: unknown) {
    const project = this.project(projectId);
    project.description = normalizeProjectDescription(description);
    this.save();
    return project;
  }
  deleteProject(projectId: string) {
    const project = this.project(projectId);
    if (this.projects.length === 1) throw Error("Keep at least one project");
    for (const task of this.tasks) if (task.projectId === projectId) this.removed.add(task.id);
    this.tasks = this.tasks.filter((task) => task.projectId !== projectId);
    this.projects.splice(this.projects.indexOf(project), 1);
    this.save();

    deleteCanvasItemsForProject(this.db, projectId);
    return { id: projectId };
  }

  importBackup(path: string): { projects: number; tasks: number; canvasItems: number; skipped: string[] } {
    if (!inspectBackup(path).projects) throw Error("The backup has no projects to import.");
    const staged = stageCopy(path);
    let source: Board;
    try {
      source = new Board(staged);
    } catch {
      removeCopy(staged);
      throw Error("This file is not a Taskazi backup.");
    }
    try {
      return this.adoptProjects(source);
    } finally {
      source.db.close();
      removeCopy(staged);
    }
  }

  protected adoptProjects(source: Board) {
    const { projects, tasks, skipped, projectIds, taskIds } = planImport(source);
    this.projects.push(...projects);
    this.tasks.push(...tasks);
    for (const task of tasks) this.touched.add(task.id);
    this.save();

    let canvasItems = 0;
    for (const project of source.projects) {
      for (const item of source.listCanvas(project.id)) {
        const taskId = item.taskId ? (taskIds.get(item.taskId) ?? null) : null;
        if (item.kind === "task" && !taskId) {
          skipped.push("A task card whose task is not in the backup was left out.");
          continue;
        }
        try {
          this.createCanvasItem(projectIds.get(project.id)!, {
            kind: item.kind,
            x: item.x,
            y: item.y,
            w: item.w,
            h: item.h,
            z: item.z,
            text: item.text,
            color: item.color,
            fill: item.fill,
            rotation: item.rotation,
            shape: item.shape,
            src: item.src,
            taskId,
            alt: item.alt,
          });
          canvasItems++;
        } catch (error) {
          skipped.push(`A ${item.kind} on the whiteboard could not be imported: ${(error as Error).message}`);
        }
      }
    }
    return { projects: projects.length, tasks: tasks.length, canvasItems, skipped };
  }

  exportDatabase() {
    const file = join(tmpdir(), `taskazi-export-${randomUUID()}.sqlite`);
    try {
      this.db.exec(`VACUUM INTO '${file.replaceAll("'", "''")}'`);
      return readFileSync(file);
    } finally {
      rmSync(file, { force: true });
    }
  }
}

export const GUARDED_METHODS = [
  "createProject",
  "renameProject",
  "setProjectDescription",
  "deleteProject",
  "createTask",
  "edit",
  "move",
  "markDone",
  "setBlocker",
  "clearBlock",
  "release",
  "revise",
  "reorder",
  "deleteTask",
  "claim",
  "update",
  "addNote",
  "block",
  "submit",
  "importBackup",
  "createCanvasItem",
  "updateCanvasItem",
  "deleteCanvasItem",
  "editProject",
  "createAgentKey",
  "revokeAgentKey",
  "removeAgentKey",
  "agentChanges",
] as const;
for (const name of GUARDED_METHODS) {
  const original = (Board.prototype as unknown as Record<string, (...args: unknown[]) => unknown>)[name];
  if (typeof original !== "function") throw Error(`Board.${name} is missing`);
  (Board.prototype as unknown as Record<string, unknown>)[name] = function (this: Board, ...args: unknown[]) {
    try {
      return original.apply(this, args);
    } catch (error) {
      this.reload();
      if (error instanceof StaleBoardError) return original.apply(this, args);
      throw error;
    }
  };
}
