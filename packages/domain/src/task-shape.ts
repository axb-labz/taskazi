import { randomUUID } from "node:crypto";
import { DEFAULT_TASK_COLOUR, RENAMED_COLOURS, TASK_COLOURS, type TaskColour } from "./colours.js";
import type { SqlRow } from "./schema.js";
import type { ChecklistInput, ChecklistItem, ChecklistState, DescriptionNode, Task } from "./types.js";

export const BOARD_STATUSES: readonly string[] = ["inbox", "ready", "in_progress", "review", "done", "discarded"];

const CHECKLIST_STATES: readonly ChecklistState[] = ["todo", "doing", "done"];

export function colourOrDefault(value: unknown): TaskColour {
  const name = typeof value === "string" ? (RENAMED_COLOURS[value] ?? value) : undefined;
  return (TASK_COLOURS as readonly string[]).includes(name as string) ? (name as TaskColour) : DEFAULT_TASK_COLOUR;
}

export function normalizeChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value) || value.length > 100) throw Error("Invalid checklist");
  const ids = new Set<string>();
  return value.map((item) => {
    const input: ChecklistInput = typeof item === "string" ? item : (item as ChecklistInput);
    const text = typeof input === "string" ? input : input?.text;
    if (typeof text !== "string" || !text.trim() || text.length > 1000) throw Error("Invalid checklist");
    const suppliedId = typeof input === "string" ? undefined : input?.id;
    if (suppliedId !== undefined && (typeof suppliedId !== "string" || suppliedId.length > 100)) throw Error("Invalid checklist");
    const id = suppliedId?.trim() || `ci_${randomUUID().slice(0, 12)}`;
    if (ids.has(id)) throw Error("Invalid checklist");
    ids.add(id);

    const suppliedState = typeof input === "string" ? undefined : input?.state;
    const state: ChecklistState = suppliedState ?? (typeof input !== "string" && input?.checked ? "done" : "todo");
    if (!CHECKLIST_STATES.includes(state)) throw Error("Invalid checklist");
    return { id, text: text.trim(), state, checked: state === "done" };
  });
}

export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number),
    date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function validColour(value: unknown): TaskColour {
  if (typeof value !== "string" || !(TASK_COLOURS as readonly string[]).includes(value)) throw Error("Invalid colour");
  return value as TaskColour;
}

export function optionalDate(value: unknown, message: string): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || !validDate(value)) throw Error(message);
  return value;
}

export function storedDescription(value: unknown): DescriptionNode[] {
  return Array.isArray(value) ? (value as DescriptionNode[]) : [];
}

function storedChecklist(value: unknown): ChecklistItem[] {
  if (!Array.isArray(value)) return [];
  return value.map((item, index) => {
    const entry = (item !== null && typeof item === "object" ? item : { text: item }) as Partial<Exclude<ChecklistInput, string>>;
    const state: ChecklistState = CHECKLIST_STATES.includes(entry.state as ChecklistState)
      ? (entry.state as ChecklistState)
      : entry.checked
        ? "done"
        : "todo";
    return {
      id: typeof entry.id === "string" && entry.id ? entry.id : `ci_stored_${index}`,
      text: typeof entry.text === "string" ? entry.text : "",
      state,
      checked: state === "done",
    };
  });
}

export function taskFromRow(row: SqlRow): Task {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    brief: row.brief,
    priority: row.priority,
    color: colourOrDefault(row.color_key),
    dueDate: row.due_date ?? undefined,
    startDate: row.start_date ?? undefined,
    labels: JSON.parse(row.labels_json),
    checklist: storedChecklist(JSON.parse(row.checklist_json)),
    description: storedDescription(JSON.parse(row.description_json ?? "[]")),
    status: row.status,
    position: row.position,
    blocker: row.blocker ?? undefined,
    evidence: row.evidence_json ? JSON.parse(row.evidence_json) : undefined,
    events: [],
  };
}
