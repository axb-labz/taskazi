import { DAY_MS, shortDate } from "../shared/dates";
export { shortDate };
type TaskListStatus = "inbox" | "ready" | "in_progress" | "review" | "done" | "discarded";
export type BoardColumn = TaskListStatus | "blocked";

export type TaskListTask = {
  id: string;
  title: string;
  status: string;
  priority: string;
  color?: string | null;
  dueDate?: string;
  startDate?: string;
  blocker?: string;
};

export function boardColumnOf(task: Pick<TaskListTask, "status" | "blocker">): BoardColumn {
  return task.status === "inbox" && task.blocker ? "blocked" : (task.status as BoardColumn);
}

export const taskListSections: ReadonlyArray<{ status: BoardColumn; label: string }> = [
  { status: "inbox", label: "To do" },
  { status: "ready", label: "Ready" },
  { status: "in_progress", label: "In progress" },
  { status: "blocked", label: "Blocked" },
  { status: "review", label: "Review" },
  { status: "done", label: "Done" },
  { status: "discarded", label: "Discarded" },
];

export type ListSortKey = "title" | "status" | "priority" | "start" | "due";
export type ListSort = { key: ListSortKey; dir: "asc" | "desc" };
export type ListFilter = BoardColumn | "all";

const PRIORITY_RANK: Record<string, number> = { urgent: 0, high: 1, normal: 2, low: 3 };

function dayNumber(iso: string): number {
  const [year, month, day] = iso.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY_MS;
}

export function dueText(dueDate: string | undefined, today: string): { text: string; late: boolean } {
  if (!dueDate) return { text: "No due date", late: false };
  const days = dayNumber(dueDate) - dayNumber(today);
  if (days < -1) return { text: `${-days} days late`, late: true };
  if (days === -1) return { text: "Yesterday", late: true };
  if (days === 0) return { text: "Today", late: false };
  if (days === 1) return { text: "Tomorrow", late: false };
  if (days < 7) return { text: `In ${days} days`, late: false };
  return { text: shortDate(dueDate), late: false };
}

export function filterByColumn(tasks: TaskListTask[], filter: ListFilter): TaskListTask[] {
  return filter === "all" ? tasks : tasks.filter((task) => boardColumnOf(task) === filter);
}

function compare(a: TaskListTask, b: TaskListTask, key: ListSortKey): number {
  switch (key) {
    case "title":
      return a.title.localeCompare(b.title);
    case "status":
      return (
        taskListSections.findIndex((section) => section.status === boardColumnOf(a)) -
        taskListSections.findIndex((section) => section.status === boardColumnOf(b))
      );
    case "priority":
      return (PRIORITY_RANK[a.priority] ?? 4) - (PRIORITY_RANK[b.priority] ?? 4);
    case "start":
      return (a.startDate ?? "").localeCompare(b.startDate ?? "");
    case "due":
      return (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
  }
}

export function sortTasks(tasks: TaskListTask[], sort: ListSort): TaskListTask[] {
  const direction = sort.dir === "asc" ? 1 : -1;
  const dateOf = (task: TaskListTask) => (sort.key === "start" ? task.startDate : sort.key === "due" ? task.dueDate : "x");
  return [...tasks].sort((a, b) => {
    const missingA = !dateOf(a);
    const missingB = !dateOf(b);
    if (missingA !== missingB) return missingA ? 1 : -1;
    return direction * compare(a, b, sort.key) || a.title.localeCompare(b.title);
  });
}

export function countByColumn(tasks: TaskListTask[]): Record<BoardColumn, number> {
  const counts = Object.fromEntries(taskListSections.map((section) => [section.status, 0])) as Record<BoardColumn, number>;
  for (const task of tasks) counts[boardColumnOf(task)] += 1;
  return counts;
}
