import type { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { normalizeAngle } from "./geometry.js";
import { NotFoundError } from "./errors.js";
import { richTextForStorage } from "./rich-text.js";
import type { SqlRow } from "./schema.js";

const CANVAS_KINDS = ["sticky", "text", "shape", "image", "task"] as const;
const CANVAS_SHAPES = ["rect", "ellipse", "line", "arrow"] as const;
export type CanvasKind = (typeof CANVAS_KINDS)[number];
export type CanvasShape = (typeof CANVAS_SHAPES)[number];

type CanvasItem = {
  id: string;
  projectId: string;
  kind: CanvasKind;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  text: string;
  color: string | null;
  fill: string | null;
  rotation: number;
  shape: CanvasShape | null;
  src: string | null;
  taskId: string | null;

  alt: string | null;
};

export type CanvasItemInput = {
  id?: string;
  kind: CanvasKind;
  x: number;
  y: number;
  w: number;
  h: number;
  z?: number;
  text?: string;
  color?: string | null;
  fill?: string | null;
  rotation?: number;
  shape?: CanvasShape | null;
  src?: string | null;
  taskId?: string | null;
  alt?: string | null;
};

const MAX_ALT = 300;
const MAX_IMAGE_CHARS = 2_000_000;
const COLOR = /^#[0-9a-fA-F]{6}$/;

export const STICKY_PALETTE = ["#fff1a8", "#d9ecff", "#dff5e6", "#ffe0d6", "#ebe4fb"];
const IMAGE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/;
const ID = /^[A-Za-z0-9_-]{1,80}$/;

export function ensureCanvasSchema(db: DatabaseSync) {
  db.exec(`CREATE TABLE IF NOT EXISTS canvas_items(
    id TEXT PRIMARY KEY, project_id TEXT NOT NULL, kind TEXT NOT NULL,
    x REAL NOT NULL, y REAL NOT NULL, w REAL NOT NULL, h REAL NOT NULL, z INTEGER NOT NULL,
    text TEXT NOT NULL DEFAULT '', color TEXT, shape TEXT, src TEXT, task_id TEXT)`);
  const columns = (db.prepare("PRAGMA table_info(canvas_items)").all() as { name: string }[]).map((column) => column.name);
  if (!columns.includes("fill")) db.exec("ALTER TABLE canvas_items ADD COLUMN fill TEXT");
  if (!columns.includes("rotation")) db.exec("ALTER TABLE canvas_items ADD COLUMN rotation REAL NOT NULL DEFAULT 0");
  if (!columns.includes("alt")) db.exec("ALTER TABLE canvas_items ADD COLUMN alt TEXT");

  if (tableExists(db, "sticky_notes")) {
    db.exec(`INSERT OR IGNORE INTO canvas_items(id,project_id,kind,x,y,w,h,z,text)
      SELECT id,project_id,'sticky',x,y,200,160,0,body FROM sticky_notes; DROP TABLE sticky_notes;`);
  }
  if (tableExists(db, "canvas_placements")) {
    db.exec(`INSERT OR IGNORE INTO canvas_items(id,project_id,kind,x,y,w,h,z,text,task_id)
      SELECT id,project_id,'task',x,y,260,120,0,'',task_id FROM canvas_placements; DROP TABLE canvas_placements;`);
  }
}

function altTextOf(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw Error("Image description must be text");
  const trimmed = value.trim();
  if (trimmed.length > MAX_ALT) throw Error(`Image description must be ${MAX_ALT} characters or fewer`);
  return trimmed || null;
}

function tableExists(db: DatabaseSync, name: string) {
  return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(name));
}

function toItem(row: SqlRow): CanvasItem {
  return {
    id: row.id,
    projectId: row.project_id,
    kind: row.kind,
    x: row.x,
    y: row.y,
    w: row.w,
    h: row.h,
    z: row.z,
    text: row.text,
    color: row.color ?? null,
    fill: row.fill ?? null,
    rotation: row.rotation ?? 0,
    shape: row.shape ?? null,
    src: row.src ?? null,
    taskId: row.task_id ?? null,
    alt: row.alt ?? null,
  };
}

function finite(value: unknown, label: string, limit: number) {
  if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > limit) throw Error(`Invalid canvas ${label}`);
  return value;
}

function normalize(data: CanvasItemInput, taskExists: (taskId: string) => boolean): Omit<CanvasItem, "id" | "projectId"> {
  if (!(CANVAS_KINDS as readonly string[]).includes(data.kind)) throw Error("Invalid canvas item kind");
  const x = finite(data.x, "position", 1_000_000);
  const y = finite(data.y, "position", 1_000_000);
  const isLine = data.kind === "shape" && (data.shape === "line" || data.shape === "arrow");
  const w = finite(data.w, "size", isLine ? 100_000 : 20_000);
  const h = finite(data.h, "size", isLine ? 100_000 : 20_000);
  if (!isLine && (w < 4 || h < 4)) throw Error("Canvas item is too small");
  const z = data.z === undefined ? 0 : Math.trunc(finite(data.z, "order", 1_000_000_000));
  const text = richTextForStorage(data.text ?? "");
  const color = data.color ?? null;
  if (color !== null && (typeof color !== "string" || !COLOR.test(color))) throw Error("Invalid canvas color");
  if (data.kind === "sticky" && color !== null && !STICKY_PALETTE.includes(color.toLowerCase()))
    throw Error("Sticky notes use one of the preset colours");
  const shape = data.kind === "shape" ? (data.shape ?? null) : null;
  if (data.kind === "shape" && !(CANVAS_SHAPES as readonly string[]).includes(shape as string)) throw Error("Invalid canvas shape");
  const src = data.kind === "image" ? (data.src ?? null) : null;
  if (data.kind === "image" && (typeof src !== "string" || src.length > MAX_IMAGE_CHARS || !IMAGE.test(src)))
    throw Error("Images must be PNG, JPEG, WebP or GIF data up to 1.5 MB");
  const alt = data.kind === "image" ? altTextOf(data.alt) : null;
  const taskId = data.kind === "task" ? (data.taskId ?? null) : null;
  if (data.kind === "task" && (typeof taskId !== "string" || !taskExists(taskId))) throw Error("Task reference not found in this project");

  const fill = data.kind === "shape" && (shape === "rect" || shape === "ellipse") ? (data.fill ?? null) : null;
  if (fill !== null && (typeof fill !== "string" || !COLOR.test(fill))) throw Error("Invalid canvas fill colour");

  const rotation = data.kind === "task" || isLine ? 0 : normalizeAngle(finite(data.rotation ?? 0, "rotation", 100_000));
  return { kind: data.kind, x, y, w, h, z, text, color, fill, rotation, shape: shape as CanvasShape | null, src, taskId, alt };
}

export function listCanvasItems(db: DatabaseSync, projectId: string): CanvasItem[] {
  return db
    .prepare("SELECT * FROM canvas_items WHERE project_id=? ORDER BY z, rowid")
    .all(projectId)
    .map((row) => toItem(row as SqlRow));
}

export function getCanvasItem(db: DatabaseSync, projectId: string, id: string): CanvasItem {
  const row = db.prepare("SELECT * FROM canvas_items WHERE project_id=? AND id=?").get(projectId, id);
  if (!row) throw new NotFoundError("Canvas item not found");
  return toItem(row as SqlRow);
}

export function createCanvasItem(
  db: DatabaseSync,
  projectId: string,
  input: CanvasItemInput,
  taskExists: (taskId: string) => boolean,
): CanvasItem {
  if (!input || typeof input !== "object") throw Error("Canvas item is required");
  const item = normalize(input, taskExists);
  let id: string;
  if (input.id === undefined) id = `cv_${randomUUID()}`;
  else {
    if (typeof input.id !== "string" || !ID.test(input.id)) throw Error("Invalid canvas item id");
    if (db.prepare("SELECT id FROM canvas_items WHERE id=?").get(input.id)) throw Error("Canvas item already exists");
    id = input.id;
  }
  const z =
    input.z === undefined
      ? Number((db.prepare("SELECT COALESCE(MAX(z),0)+1 AS z FROM canvas_items WHERE project_id=?").get(projectId) as { z: number }).z)
      : item.z;
  db.prepare(
    "INSERT INTO canvas_items(id,project_id,kind,x,y,w,h,z,text,color,fill,rotation,shape,src,task_id,alt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  ).run(
    id,
    projectId,
    item.kind,
    item.x,
    item.y,
    item.w,
    item.h,
    z,
    item.text,
    item.color,
    item.fill,
    item.rotation,
    item.shape,
    item.src,
    item.taskId,
    item.alt,
  );
  return getCanvasItem(db, projectId, id);
}

export function updateCanvasItem(
  db: DatabaseSync,
  projectId: string,
  id: string,
  patch: Partial<CanvasItemInput>,
  taskExists: (taskId: string) => boolean,
): CanvasItem {
  const current = getCanvasItem(db, projectId, id);
  if (patch.kind !== undefined && patch.kind !== current.kind) throw Error("A canvas item's kind cannot change");
  const merged = normalize(
    {
      kind: current.kind,
      x: current.x,
      y: current.y,
      w: current.w,
      h: current.h,
      z: current.z,
      text: current.text,
      color: current.color,
      fill: current.fill,
      rotation: current.rotation,
      shape: current.shape,
      src: current.src,
      taskId: current.taskId,
      alt: current.alt,
      ...patch,
    } as CanvasItemInput,
    taskExists,
  );
  db.prepare(
    "UPDATE canvas_items SET x=?,y=?,w=?,h=?,z=?,text=?,color=?,fill=?,rotation=?,shape=?,src=?,task_id=?,alt=? WHERE project_id=? AND id=?",
  ).run(
    merged.x,
    merged.y,
    merged.w,
    merged.h,
    merged.z,
    merged.text,
    merged.color,
    merged.fill,
    merged.rotation,
    merged.shape,
    merged.src,
    merged.taskId,
    merged.alt,
    projectId,
    id,
  );
  return getCanvasItem(db, projectId, id);
}

export function deleteCanvasItem(db: DatabaseSync, projectId: string, id: string) {
  const result = db.prepare("DELETE FROM canvas_items WHERE project_id=? AND id=?").run(projectId, id);
  if (!Number(result.changes)) throw new NotFoundError("Canvas item not found");
  return { id };
}

export function deleteCanvasItemsForTask(db: DatabaseSync, taskId: string) {
  db.prepare("DELETE FROM canvas_items WHERE kind='task' AND task_id=?").run(taskId);
}

export function deleteCanvasItemsForProject(db: DatabaseSync, projectId: string) {
  db.prepare("DELETE FROM canvas_log WHERE project_id=?").run(projectId);
  db.prepare("DELETE FROM canvas_items WHERE project_id=?").run(projectId);
}

const ITEM_NAMES: Record<CanvasKind, string> = { sticky: "sticky note", text: "text", shape: "shape", image: "image", task: "task card" };

function wordsOf(text: string): string {
  const plain = text
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > 60 ? `${plain.slice(0, 57)}...` : plain;
}

export function describeCanvasCreated(item: CanvasItem): string {
  const words = wordsOf(item.text);
  return words ? `Added a ${ITEM_NAMES[item.kind]}: "${words}"` : `Added a ${ITEM_NAMES[item.kind]}`;
}

export function describeCanvasDeleted(item: CanvasItem): string {
  return `Deleted a ${ITEM_NAMES[item.kind]}`;
}

export function describeCanvasChange(before: CanvasItem, after: CanvasItem): string {
  const changes: string[] = [];
  if (before.x !== after.x || before.y !== after.y) changes.push("moved");
  if (before.w !== after.w || before.h !== after.h) changes.push("resized");
  if (before.rotation !== after.rotation) changes.push("turned");
  if (before.text !== after.text || before.alt !== after.alt) changes.push("edited");
  if (before.color !== after.color || before.fill !== after.fill || before.shape !== after.shape) changes.push("restyled");
  if (!changes.length) return "";
  const first = changes[0][0].toUpperCase() + changes[0].slice(1);
  const phrase = changes.length === 1 ? first : `${first} and ${changes.slice(1).join(" and ")}`;
  return `${phrase} a ${ITEM_NAMES[after.kind]}`;
}
