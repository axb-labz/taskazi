import { dueText, shortDate, type TaskListTask } from "./task-list";

export type ChecklistEntry = { checked: boolean };

export type BoardCard = TaskListTask & { brief?: string; checklist?: ChecklistEntry[] };

export function checklistProgress(task: BoardCard): { done: number; total: number } {
  const items = task.checklist ?? [];
  const done = items.filter((item) => item.checked).length;
  return { done, total: items.length };
}

export function dueFor(task: BoardCard, today: string): { text: string; late: boolean } {
  if (!task.dueDate) return { text: "", late: false };
  if (task.status === "done" || task.status === "discarded") return { text: shortDate(task.dueDate), late: false };
  return dueText(task.dueDate, today);
}
