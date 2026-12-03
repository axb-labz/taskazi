import { DEFAULT_TASK_COLOUR, type TaskColour } from "./colours.js";
import { NotFoundError } from "./errors.js";
import { validateDescription } from "./descriptions.js";
import { deleteCanvasItemsForTask } from "./canvas.js";
import { randomUUID } from "node:crypto";
import { LIMITS, optionalText, rejectUnknown, requirePriority, requireText, textList } from "./input.js";
import { sanitizeText, sanitizeValue } from "./sanitize.js";
import { BOARD_STATUSES, normalizeChecklist, optionalDate, validColour } from "./task-shape.js";
import { COLUMN_NAMES, changedFields, fieldsOf, listOf } from "./history-text.js";
import type { Status, ChecklistInput, DescriptionNode, Task } from "./types.js";
import { BoardStore } from "./board-store.js";

const CREATE_FIELDS = ["title", "brief", "status", "priority", "color", "dueDate", "startDate", "labels", "checklist", "description"];
const EDIT_FIELDS = ["title", "brief", "priority", "color", "dueDate", "startDate", "labels", "checklist", "description"];

export type NewTaskInput = {
  title: string;
  status?: Status;
  brief?: string;
  priority?: Task["priority"];
  color?: TaskColour;
  dueDate?: string;
  startDate?: string;
  labels?: string[];
  checklist?: ChecklistInput[];
  description?: DescriptionNode[];
};

export abstract class TaskBoard extends BoardStore {
  protected buildTask(projectId: string, data: unknown, status: Status): Task {
    const fields = data as Record<string, unknown>;
    const dueDate = optionalDate(fields.dueDate, "Invalid due date");
    const startDate = optionalDate(fields.startDate, "Invalid start date");
    if (startDate && dueDate && startDate > dueDate) throw Error("Start date must be on or before the due date");
    if (fields.description !== undefined) validateDescription(fields.description);
    return {
      id: `t_${randomUUID().slice(0, 8)}`,
      projectId,
      title: requireText(fields.title, "Task title", LIMITS.title),
      brief: optionalText(fields.brief, "Brief", LIMITS.brief),
      labels: fields.labels === undefined ? [] : textList(fields.labels, "Labels", LIMITS.labels),
      priority: fields.priority === undefined ? "normal" : requirePriority(fields.priority),
      color: fields.color === undefined ? DEFAULT_TASK_COLOUR : validColour(fields.color),
      dueDate,
      startDate,
      checklist: normalizeChecklist(fields.checklist ?? []),
      description: fields.description === undefined ? undefined : (fields.description as DescriptionNode[]),
      status,
      position: this.nextPosition(projectId, status),
      events: [],
    };
  }

  createTask(projectId: string, data: NewTaskInput, actor = "human") {
    this.project(projectId);
    rejectUnknown(data, CREATE_FIELDS);
    const status = data.status ?? "inbox";
    if (!BOARD_STATUSES.includes(status)) throw Error("Invalid status");
    if (status !== "inbox" && status !== "ready") throw Error("New tasks start in To do or Ready");
    const task = this.buildTask(projectId, data, status);
    this.tasks.push(task);
    this.touched.add(task.id);
    this.event(task, actor, "created", actor === "human" ? "Task created" : `Task created by ${actor}`);
    return task;
  }

  getTask(projectId: string, id: string) {
    const task = this.tasks.find((item) => item.id === id && item.projectId === projectId);
    if (!task) throw new NotFoundError("Task not found");
    this.touched.add(task.id);
    return task;
  }

  edit(
    projectId: string,
    id: string,
    data: {
      title?: string;
      brief?: string;
      priority?: Task["priority"];
      color?: TaskColour;
      dueDate?: string | null;
      startDate?: string | null;
      labels?: string[];
      checklist?: ChecklistInput[];
      description?: DescriptionNode[];
    },
    actor = "human",
  ) {
    rejectUnknown(data, EDIT_FIELDS);
    if (data.description !== undefined) validateDescription(data.description);
    const task = this.getTask(projectId, id);

    const startDate = data.startDate !== undefined ? optionalDate(data.startDate, "Invalid start date") : task.startDate;
    const dueDate = data.dueDate !== undefined ? optionalDate(data.dueDate, "Invalid due date") : task.dueDate;
    if (startDate && dueDate && startDate > dueDate) throw Error("Start date must be on or before the due date");
    const next = {
      title: data.title !== undefined ? requireText(data.title, "Task title", LIMITS.title) : task.title,
      brief: data.brief !== undefined ? optionalText(data.brief, "Brief", LIMITS.brief) : task.brief,
      priority: data.priority !== undefined ? requirePriority(data.priority) : task.priority,
      color: data.color !== undefined ? validColour(data.color) : task.color,
      labels: data.labels !== undefined ? textList(data.labels, "Labels", LIMITS.labels) : task.labels,
      checklist: data.checklist !== undefined ? normalizeChecklist(data.checklist) : task.checklist,
    };
    const before = fieldsOf(task);
    Object.assign(task, next, { startDate, dueDate });
    if (data.description !== undefined) task.description = data.description;
    const changed = changedFields(before, fieldsOf(task));
    this.event(task, actor, "edited", changed.length ? `Changed ${listOf(changed)}` : "Task details updated");
    return task;
  }

  search(projectId: string, filters: { query?: string; priority?: string; label?: string; status?: string } = {}) {
    if (Object.values(filters).some((value) => value !== undefined && typeof value !== "string"))
      throw Error("Search filters must each be given once");
    return this.list(projectId).filter(
      (task) =>
        (!filters.query || `${task.title} ${task.brief} ${task.labels.join(" ")}`.toLowerCase().includes(filters.query.toLowerCase())) &&
        (!filters.priority || task.priority === filters.priority) &&
        (!filters.label || task.labels.includes(filters.label)) &&
        (!filters.status || task.status === filters.status),
    );
  }

  protected nextPosition(projectId: string, status: Status) {
    return this.tasks
      .filter((task) => task.projectId === projectId && task.status === status)
      .reduce((position, task) => Math.max(position, task.position + 1), 0);
  }

  list(projectId: string) {
    this.project(projectId);
    return this.tasks.filter((task) => task.projectId === projectId).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  }

  listReady(projectId: string) {
    return this.list(projectId).filter((task) => task.status === "ready" && !task.blocker);
  }

  claim(projectId: string, id: string, actor: string) {
    const task = this.getTask(projectId, id);
    this.relocate(projectId, task, "in_progress", actor, "Started work");
    return task;
  }

  update(projectId: string, id: string, text: string, actor = "agent") {
    const task = this.getTask(projectId, id);
    this.event(task, actor, "progress", requireText(text, "Update", LIMITS.note));
    return task;
  }

  protected requireOpen(task: Task) {
    if (["done", "discarded"].includes(task.status)) throw Error("Only open work can be blocked");
  }

  block(projectId: string, id: string, reason: string, actor = "agent") {
    const text = requireText(reason, "Blocker reason", LIMITS.reason);
    const task = this.getTask(projectId, id);
    this.requireOpen(task);
    task.position = this.nextPosition(projectId, "inbox");
    task.status = "inbox";
    task.blocker = sanitizeText(text);
    this.event(task, actor, "blocked", text);
    return task;
  }

  clearBlock(projectId: string, id: string, actor = "human") {
    const task = this.getTask(projectId, id);
    if (!task.blocker) throw Error("Task is not blocked");
    task.position = this.nextPosition(projectId, "ready");
    task.blocker = undefined;
    task.status = "ready";
    this.event(task, actor, "unblocked", "Blocker cleared");
    return task;
  }

  addNote(projectId: string, id: string, text: string, actor = "human") {
    const note = requireText(text, "Comment", LIMITS.comment);
    const task = this.getTask(projectId, id);
    this.event(task, actor, "note", note);
    return task;
  }

  release(projectId: string, id: string, actor = "human") {
    const task = this.getTask(projectId, id);
    if (task.status !== "in_progress") throw Error("Task is not in progress");
    task.position = this.nextPosition(projectId, "ready");
    task.status = "ready";
    this.event(task, actor, "released", "Work released");
    return task;
  }

  submit(projectId: string, id: string, evidence: unknown, actor = "agent") {
    const task = this.getTask(projectId, id);
    task.position = this.nextPosition(projectId, "review");
    task.evidence = sanitizeValue(evidence);
    task.status = "review";
    this.event(task, actor, "submitted", "Evidence submitted for review");
    return task;
  }

  revise(projectId: string, id: string, note: string, actor = "human") {
    const text = requireText(note, "Revision note", LIMITS.note);
    const task = this.getTask(projectId, id);
    if (task.status !== "review") throw Error("Task is not in review");
    task.position = this.nextPosition(projectId, "ready");
    task.status = "ready";
    this.event(task, actor, "revision", text);
    return task;
  }

  markDone(projectId: string, id: string, actor = "human", text = "Marked done") {
    const task = this.getTask(projectId, id);
    if (task.status === "done") return task;
    if (task.status === "discarded") throw Error("A discarded task cannot be completed. Move it back first");
    task.blocker = undefined;
    task.position = this.nextPosition(projectId, "done");
    task.status = "done";
    this.event(task, actor, "done", text);
    return task;
  }

  move(projectId: string, id: string, status: Status, actor = "human") {
    const task = this.getTask(projectId, id);
    if (!BOARD_STATUSES.includes(status)) throw Error("Invalid status");
    if (status === "done") return this.markDone(projectId, id, actor);
    if (task.status === status && !task.blocker) return task;
    return this.relocate(projectId, task, status, actor);
  }

  setBlocker(projectId: string, id: string, reason: string, actor = "human") {
    const task = this.getTask(projectId, id);
    if (typeof reason !== "string" || !reason.trim() || reason.length > 500)
      throw Error("Blocker reason is required (up to 500 characters)");
    this.requireOpen(task);
    task.position = this.nextPosition(projectId, "inbox");
    task.status = "inbox";
    task.blocker = sanitizeText(reason.trim());
    this.event(task, actor, "blocked", task.blocker);
    return task;
  }

  deleteTask(projectId: string, id: string, actor = "human") {
    const task = this.getTask(projectId, id);
    this.tasks.splice(this.tasks.indexOf(task), 1);
    this.touched.delete(task.id);
    this.removed.add(task.id);
    this.save();

    this.db
      .prepare("INSERT INTO removed_tasks(project_id,title,actor,at) VALUES(?,?,?,?)")
      .run(projectId, task.title, actor, new Date().toISOString());
    deleteCanvasItemsForTask(this.db, id);
    return { id };
  }

  reorder(projectId: string, status: Status, ids: string[], actor = "human") {
    if (!Array.isArray(ids)) throw Error("Reorder needs a list of task ids");
    const current = this.list(projectId).filter((task) => task.status === status);
    if (ids.length !== current.length || new Set(ids).size !== ids.length || ids.some((id) => !current.some((task) => task.id === id)))
      throw Error("Reorder must contain each task in this column exactly once");
    ids.forEach((id, index) => (this.getTask(projectId, id).position = index));
    if (ids.length) this.event(this.getTask(projectId, ids[0]), actor, "reordered", "Column order changed");
    else this.save();
    return this.list(projectId);
  }

  protected relocate(projectId: string, task: Task, status: Status, actor: string, text?: string) {
    const from = task.status;
    if (task.blocker) this.record(task, actor, "unblocked", `Blocker cleared by a move to ${COLUMN_NAMES[status]}`);
    task.blocker = undefined;
    task.position = this.nextPosition(projectId, status);
    task.status = status;
    if (text) this.record(task, actor, "claimed", text);
    else if (from !== status) this.record(task, actor, "moved", `Moved from ${COLUMN_NAMES[from]} to ${COLUMN_NAMES[status]}`);
    this.save();
    return task;
  }
}
