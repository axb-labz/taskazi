import { localDayOf } from "../shared/dates";
import { addDays } from "../calendar/calendar-view";
import { boardColumnOf } from "../tasks/task-list";

type HomeEvent = { actor: string; kind: string; text: string; at: string };
export type HomeTask = {
  id: string;
  title: string;
  status: string;
  priority: string;
  color?: string | null;
  dueDate?: string;
  startDate?: string;
  blocker?: string;
  checklist?: (string | { checked: boolean; text?: string })[];
  events?: HomeEvent[];
};

const CLOSED = new Set(["done", "discarded"]);
const WEEK = 7;

export type Summary = {
  active: number;
  overdue: number;
  dueThisWeek: number;
  blocked: number;
  inProgress: number;
  doneThisWeek: number;
};

function isActive(task: HomeTask) {
  return !CLOSED.has(task.status);
}

function completedOn(task: HomeTask, since: string) {
  return (task.events ?? []).some((event) => event.kind === "done" && localDayOf(event.at) >= since);
}

export function summarize(tasks: HomeTask[], today: string): Summary {
  const active = tasks.filter(isActive);
  const weekEnd = addDays(today, WEEK - 1);
  const weekStart = addDays(today, -(WEEK - 1));
  return {
    active: active.length,
    overdue: active.filter((task) => task.dueDate && task.dueDate < today).length,
    dueThisWeek: active.filter((task) => task.dueDate && task.dueDate >= today && task.dueDate <= weekEnd).length,
    blocked: active.filter((task) => task.blocker).length,
    inProgress: active.filter((task) => boardColumnOf(task) === "in_progress").length,
    doneThisWeek: tasks.filter((task) => completedOn(task, weekStart)).length,
  };
}

export function overdueTasks(tasks: HomeTask[], today: string): HomeTask[] {
  return tasks
    .filter((task) => isActive(task) && task.dueDate !== undefined && task.dueDate < today)
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "") || a.title.localeCompare(b.title));
}

type DayGroup = { date: string; tasks: HomeTask[] };

export function nextSevenDays(tasks: HomeTask[], today: string): DayGroup[] {
  const end = addDays(today, WEEK - 1);
  const groups = new Map<string, HomeTask[]>();
  for (const task of tasks.filter(isActive)) {
    if (!task.dueDate || task.dueDate < today || task.dueDate > end) continue;
    groups.set(task.dueDate, [...(groups.get(task.dueDate) ?? []), task]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => ({ date, tasks: list.sort((a, b) => a.title.localeCompare(b.title)) }));
}

type InProgressItem = {
  id: string;
  title: string;
  dueDate?: string;
  done: number;
  total: number;
  priority: string;
  color?: string | null;
  next?: string;
};

export function inProgress(tasks: HomeTask[]): InProgressItem[] {
  return tasks
    .filter((task) => boardColumnOf(task) === "in_progress")
    .map((task) => {
      const items = task.checklist ?? [];
      const open = items.find((item) => typeof item === "string" || !item.checked);
      return {
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        done: items.filter((item) => typeof item !== "string" && item.checked).length,
        total: items.length,
        priority: task.priority,
        color: task.color ?? null,
        next: open === undefined ? undefined : typeof open === "string" ? open : open.text,
      };
    })
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.title.localeCompare(b.title));
}

type ReadyItem = { id: string; title: string; dueDate?: string; priority: string; color?: string | null };

const PRIORITY_ORDER = ["urgent", "high", "normal", "low"];

export function readyTasks(tasks: HomeTask[]): ReadyItem[] {
  const rank = (priority: string) => (PRIORITY_ORDER.indexOf(priority) === -1 ? PRIORITY_ORDER.length : PRIORITY_ORDER.indexOf(priority));
  return tasks
    .filter((task) => boardColumnOf(task) === "ready")
    .sort(
      (a, b) =>
        rank(a.priority) - rank(b.priority) || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || a.title.localeCompare(b.title),
    )
    .map((task) => ({ id: task.id, title: task.title, dueDate: task.dueDate, priority: task.priority, color: task.color ?? null }));
}

const DETAIL_KINDS = new Set(["moved", "blocked", "submitted", "progress"]);

const CHANGE_LABELS: Record<string, string> = {
  done: "Completed",
  blocked: "Blocked",
  unblocked: "Unblocked",
  moved: "Moved",
  discarded: "Discarded",
  revision: "Sent back",
  released: "Released",
  submitted: "Submitted for review",
  progress: "Progress note",
  note: "Comment",
};

export type Change = { taskId: string; title: string; kind: string; label: string; detail: string; byline: string; at: string };

export function bylineOf(actor: string): string {
  if (actor === "agent") return "Agent";
  return actor.startsWith("agent:") ? actor.slice("agent:".length) : "";
}

export function recentChanges(tasks: HomeTask[], limit = 6): Change[] {
  const changes: Change[] = [];
  for (const task of tasks) {
    const latest = (task.events ?? []).filter((event) => event.kind in CHANGE_LABELS).sort((a, b) => b.at.localeCompare(a.at))[0];
    if (!latest) continue;
    changes.push({
      taskId: task.id,
      title: task.title,
      kind: latest.kind,
      label: CHANGE_LABELS[latest.kind],
      detail: DETAIL_KINDS.has(latest.kind) ? latest.text : "",
      byline: bylineOf(latest.actor),
      at: latest.at,
    });
  }
  return changes.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
