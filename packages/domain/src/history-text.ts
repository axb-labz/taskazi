import type { Status, Task } from "./types.js";

export const COLUMN_NAMES: Record<Status, string> = {
  inbox: "To do",
  ready: "Ready",
  in_progress: "In progress",
  review: "Review",
  done: "Done",
  discarded: "Discarded",
};

const EDIT_LABELS: Record<string, string> = {
  title: "title",
  brief: "brief",
  priority: "priority",
  color: "colour",
  dueDate: "due date",
  startDate: "start date",
  labels: "labels",
  checklist: "checklist",
  description: "notes",
};

export function fieldsOf(task: Task): Record<string, unknown> {
  return {
    title: task.title,
    brief: task.brief,
    priority: task.priority,
    color: task.color,
    dueDate: task.dueDate,
    startDate: task.startDate,
    labels: task.labels,
    checklist: task.checklist,
    description: task.description,
  };
}

export function changedFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  return Object.keys(EDIT_LABELS)
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map((key) => EDIT_LABELS[key]);
}

export function listOf(words: string[]): string {
  if (words.length <= 2) return words.join(" and ");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}
