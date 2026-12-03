import type { DatabaseSync } from "node:sqlite";
import type { Project, Task } from "./types.js";
import type { SqlRow } from "./schema.js";

type LoadedBoard = { projects: Project[]; tasks: Task[] };
type TaskRecord = { row: string; events: number };
export type Persisted = { projects: Map<string, string>; tasks: Map<string, TaskRecord> };

export const emptyPersisted = (): Persisted => ({ projects: new Map(), tasks: new Map() });

const TASK_COLUMNS = [
  "id",
  "project_id",
  "title",
  "brief",
  "status",
  "position",
  "blocker",
  "evidence_json",
  "priority",
  "due_date",
  "start_date",
  "labels_json",
  "checklist_json",
  "description_json",
  "color_key",
] as const;

export function readVersion(db: DatabaseSync): number {
  const row = db.prepare("SELECT version FROM state WHERE id=1").get() as { version: number } | undefined;
  return row?.version ?? 0;
}

export function bumpVersion(db: DatabaseSync, current: number): number {
  const next = current + 1;
  db.prepare("INSERT INTO state(id,payload,version) VALUES(1,'',?) ON CONFLICT(id) DO UPDATE SET version=excluded.version, payload=''").run(
    next,
  );
  return next;
}

export function loadBoard(db: DatabaseSync, toTask: (row: SqlRow) => Task): LoadedBoard {
  const projects = db.prepare("SELECT id,name,description FROM projects").all() as Project[];
  const events = groupByTask(db.prepare("SELECT task_id,actor,kind,text,at FROM activity ORDER BY task_id,id").all() as SqlRow[]);
  const tasks = (db.prepare("SELECT * FROM tasks").all() as SqlRow[]).map((row) => {
    const task = toTask(row);
    task.events = (events.get(task.id) ?? []).map(({ actor, kind, text, at }) => ({ actor, kind, text, at }));
    return task;
  });
  return { projects, tasks };
}

function groupByTask(rows: SqlRow[]): Map<string, SqlRow[]> {
  const groups = new Map<string, SqlRow[]>();
  for (const row of rows) {
    const group = groups.get(row.task_id);
    if (group) group.push(row);
    else groups.set(row.task_id, [row]);
  }
  return groups;
}

export function signatures(board: LoadedBoard): Persisted {
  return {
    projects: new Map(board.projects.map((project) => [project.id, JSON.stringify(project)])),
    tasks: new Map(board.tasks.map((task) => [task.id, taskSignature(task)])),
  };
}

export type Pending = { projects: Project[]; tasks: Task[]; removed: string[] };

function taskSignature(task: Task): TaskRecord {
  return {
    row: JSON.stringify({ ...task, events: undefined }),
    events: task.events.length,
  };
}

export function writeChanges(db: DatabaseSync, pending: Pending, previous: Persisted): Persisted {
  const next: Persisted = { projects: new Map(), tasks: new Map(previous.tasks) };
  for (const project of pending.projects) next.projects.set(project.id, JSON.stringify(project));
  for (const id of pending.removed) {
    if (previous.tasks.has(id)) removeTask(db, id);
    next.tasks.delete(id);
  }
  for (const id of previous.projects.keys()) if (!next.projects.has(id)) db.prepare("DELETE FROM projects WHERE id=?").run(id);
  for (const project of pending.projects) {
    if (previous.projects.get(project.id) !== next.projects.get(project.id)) {
      db.prepare(
        "INSERT INTO projects(id,name,description) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description",
      ).run(project.id, project.name, project.description);
    }
  }
  for (const task of pending.tasks) {
    const before = previous.tasks.get(task.id);
    const after = taskSignature(task);
    if (!before) {
      insertTask(db, task);
    } else {
      if (before.row !== after.row) updateTask(db, task);
      if (after.events < before.events) replaceEvents(db, task);
      else if (after.events > before.events) appendEvents(db, task, before.events);
    }
    next.tasks.set(task.id, after);
  }
  return next;
}

function taskValues(task: Task): (string | number | null)[] {
  return [
    task.id,
    task.projectId,
    task.title,
    task.brief,
    task.status,
    task.position,
    task.blocker ?? null,
    task.evidence === undefined ? null : JSON.stringify(task.evidence),
    task.priority,
    task.dueDate ?? null,
    task.startDate ?? null,
    JSON.stringify(task.labels),
    JSON.stringify(task.checklist),
    JSON.stringify(task.description ?? []),
    task.color,
  ];
}

function insertTask(db: DatabaseSync, task: Task): void {
  db.prepare(`INSERT INTO tasks(${TASK_COLUMNS.join(",")}) VALUES(${TASK_COLUMNS.map(() => "?").join(",")})`).run(...taskValues(task));
  appendEvents(db, task, 0);
}

function updateTask(db: DatabaseSync, task: Task): void {
  const values = taskValues(task);
  db.prepare(
    `UPDATE tasks SET ${TASK_COLUMNS.slice(1)
      .map((column) => `${column}=?`)
      .join(",")} WHERE id=?`,
  ).run(...values.slice(1), task.id);
}

function replaceEvents(db: DatabaseSync, task: Task): void {
  db.prepare("DELETE FROM activity WHERE task_id=?").run(task.id);
  appendEvents(db, task, 0);
}

function appendEvents(db: DatabaseSync, task: Task, stored: number): void {
  const insert = db.prepare("INSERT INTO activity(task_id,actor,kind,text,at) VALUES(?,?,?,?,?)");
  for (const event of task.events.slice(stored)) insert.run(task.id, event.actor, event.kind, event.text, event.at);
}

function removeTask(db: DatabaseSync, id: string): void {
  db.prepare("DELETE FROM activity WHERE task_id=?").run(id);
  db.prepare("DELETE FROM tasks WHERE id=?").run(id);
}
