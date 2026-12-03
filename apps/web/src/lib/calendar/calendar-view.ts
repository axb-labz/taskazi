import { localDayOf } from "../shared/dates";
import { DAY_MS, addDays, daysBetween, isoOf, parseIso, shortDate, weekStartOf } from "../shared/dates";
export { addDays, daysBetween, isoOf, parseIso, shortDate, weekStartOf };
import { boardColumnOf, taskListSections, type BoardColumn } from "../tasks/task-list";

export type CalendarTask = {
  id: string;
  title: string;
  status: string;
  priority: string;
  color?: string | null;
  dueDate?: string;
  startDate?: string;
  blocker?: string;
  events?: { kind: string; at: string }[];
};

type GanttDay = {
  date: string;
  dayNumber: number;
  weekday: string;
  month: string;
  isToday: boolean;
  isWeekend: boolean;
  isWeekStart: boolean;
};
type GanttRange = { start: string; end: string; days: GanttDay[] };
export type GanttBar = {
  task: CalendarTask;
  from: number;
  span: number;
  milestone: boolean;
  clippedStart: boolean;
  clippedEnd: boolean;
  tone: BarTone;

  carried: boolean;
};
type BarTone = "planned" | "ready" | "progress" | "review" | "blocked" | "overdue" | "done";
export type Reschedule = { startDate?: string; dueDate?: string };

const ACTIVE_EXCLUDED = new Set(["done", "discarded"]);

export function isOnCalendar(task: CalendarTask): boolean {
  return task.status !== "discarded";
}

export function ganttRange(today: string, weekOffset = 0, weeks = 4): GanttRange {
  const start = addDays(weekStartOf(today), weekOffset * 7);
  const count = weeks * 7;
  const end = addDays(start, count - 1);
  const days: GanttDay[] = Array.from({ length: count }, (_, index) => {
    const date = addDays(start, index);
    const time = parseIso(date);
    const dayOfWeek = new Date(time).getUTCDay();
    return {
      date,
      dayNumber: new Date(time).getUTCDate(),
      weekday: new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(time),
      month: new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC" }).format(time),
      isToday: date === today,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      isWeekStart: index % 7 === 0,
    };
  });
  return { start, end, days };
}

export function toneOf(task: CalendarTask, today: string): BarTone {
  if (task.status === "done") return "done";
  if (task.blocker) return "blocked";
  if (task.dueDate && task.dueDate < today && !ACTIVE_EXCLUDED.has(task.status)) return "overdue";
  const column: BoardColumn = boardColumnOf(task);
  if (column === "in_progress") return "progress";
  if (column === "review") return "review";

  if (column === "ready") return "ready";
  return "planned";
}

export function barFor(task: CalendarTask, range: GanttRange, today: string): GanttBar | null {
  if (!isOnCalendar(task)) return null;
  const start = task.startDate ?? task.dueDate;
  const end = task.dueDate ?? task.startDate;
  if (!start || !end) return null;
  if (start > range.end) return null;
  if (end < range.start) {
    if (ACTIVE_EXCLUDED.has(task.status)) return null;
    return { task, from: 0, span: 1, milestone: false, clippedStart: true, clippedEnd: false, tone: toneOf(task, today), carried: true };
  }
  const from = Math.max(0, daysBetween(range.start, start));
  const to = Math.min(range.days.length - 1, daysBetween(range.start, end));
  const milestone = !task.startDate && !!task.dueDate;
  return {
    task,
    from,
    span: milestone ? 1 : to - from + 1,
    milestone,
    clippedStart: start < range.start,
    clippedEnd: end > range.end,
    tone: toneOf(task, today),
    carried: false,
  };
}

export function ganttRows(tasks: CalendarTask[], range: GanttRange, today: string): GanttBar[] {
  return tasks
    .map((task) => barFor(task, range, today))
    .filter((bar): bar is GanttBar => bar !== null)
    .sort((a, b) => a.from - b.from || a.span - b.span || a.task.title.localeCompare(b.task.title));
}

export function rescheduleToDay(task: CalendarTask, date: string): Reschedule | null {
  if (!task.dueDate) return null;
  return reschedule(task, "move", daysBetween(task.dueDate, date));
}

export function reschedule(task: CalendarTask, mode: "move" | "start" | "end", days: number): Reschedule | null {
  if (days === 0) return null;
  const shift = (value: string) => addDays(value, days);
  if (task.dueDate && !task.startDate) {
    return mode === "move" ? { dueDate: shift(task.dueDate) } : null;
  }
  if (!task.dueDate && task.startDate) {
    return mode === "move" ? { startDate: shift(task.startDate) } : null;
  }
  if (!task.startDate || !task.dueDate) return null;
  if (mode === "move") return { startDate: shift(task.startDate), dueDate: shift(task.dueDate) };
  if (mode === "start") {
    const next = shift(task.startDate);
    return next > task.dueDate ? null : { startDate: next };
  }
  const next = shift(task.dueDate);
  return next < task.startDate ? null : { dueDate: next };
}

type SidebarItem = { id: string; title: string; detail: string; date?: string; tone: BarTone };
export type SidebarSummary = {
  overdue: number;
  dueSoon: number;
  blocked: number;
  inProgress: number;
  unscheduled: number;
  completedWeek: number;
  unscheduledItems: SidebarItem[];
  columns: { key: BoardColumn; label: string; count: number }[];
  totalActive: number;
};

const COLUMN_ORDER: BoardColumn[] = ["inbox", "ready", "in_progress", "blocked", "review"];

export function sidebarSummary(tasks: CalendarTask[], today: string): SidebarSummary {
  const active = tasks.filter((task) => !ACTIVE_EXCLUDED.has(task.status));

  const weekAgo = addDays(today, -6);
  const overdue = active.filter((task) => task.dueDate && task.dueDate < today);
  const dueSoon = active.filter((task) => task.dueDate && task.dueDate >= today && task.dueDate <= addDays(today, 6));
  const blocked = active.filter((task) => task.blocker);
  const inProgress = active.filter((task) => boardColumnOf(task) === "in_progress");
  const unscheduled = active.filter((task) => !task.dueDate && !task.startDate);
  const completedWeek = tasks.filter((task) =>
    task.events?.some((event) => event.kind === "done" && localDayOf(event.at) >= weekAgo),
  ).length;

  const unscheduledItems = unscheduled.map((task) => ({
    id: task.id,
    title: task.title,
    detail: "Nothing scheduled",
    tone: toneOf(task, today),
  }));

  const counts = new Map<BoardColumn, number>();
  for (const task of active) counts.set(boardColumnOf(task), (counts.get(boardColumnOf(task)) ?? 0) + 1);
  const columns = COLUMN_ORDER.map((key) => ({
    key,
    label: taskListSections.find((section) => section.status === key)?.label ?? key,
    count: counts.get(key) ?? 0,
  }));

  return {
    overdue: overdue.length,
    dueSoon: dueSoon.length,
    blocked: blocked.length,
    inProgress: inProgress.length,
    unscheduled: unscheduled.length,
    completedWeek,
    unscheduledItems,
    columns,
    totalActive: active.length,
  };
}

export function isoWeek(date: string): number {
  const time = new Date(parseIso(date));
  const weekday = time.getUTCDay() || 7;
  time.setUTCDate(time.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(time.getUTCFullYear(), 0, 1);
  return Math.ceil(((time.getTime() - yearStart) / DAY_MS + 1) / 7);
}

type Slot = { kind: "day"; index: number; day: GanttDay } | { kind: "year"; year: number };

export function slotsFor(days: GanttDay[]): Slot[] {
  const slots: Slot[] = [];
  days.forEach((day, index) => {
    if (index > 0 && day.date.endsWith("-01-01")) slots.push({ kind: "year", year: Number(day.date.slice(0, 4)) });
    slots.push({ kind: "day", index, day });
  });
  return slots;
}

export function columnOf(slots: Slot[], dayIndex: number): number {
  const position = slots.findIndex((slot) => slot.kind === "day" && slot.index === dayIndex);
  return position < 0 ? 2 : position + 2;
}

type HeaderSegment = { col: number; span: number; label: string };

export function weekSegments(slots: Slot[]): HeaderSegment[] {
  const segments: HeaderSegment[] = [];
  let previousWasBand = true;
  slots.forEach((slot, position) => {
    if (slot.kind === "year") {
      previousWasBand = true;
      return;
    }
    const isSunday = new Date(parseIso(slot.day.date)).getUTCDay() === 0;
    const startsWeek = isSunday || slot.index === 0;
    const last = segments.at(-1);
    if (!startsWeek && !previousWasBand && last) {
      last.span += 1;
    } else {
      segments.push({ col: position + 2, span: 1, label: startsWeek ? `Week ${isoWeek(addDays(slot.day.date, 3))}` : "" });
    }
    previousWasBand = false;
  });
  return segments;
}

type KeyReschedule = { mode: "move" | "start" | "end"; days: number };

export function keyToReschedule(key: string, keys: { shift: boolean; mod: boolean; alt: boolean }): KeyReschedule | null {
  const days = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
  if (days === 0 || keys.alt) return null;
  if (keys.shift && keys.mod) return { mode: "end", days };
  if (keys.shift) return { mode: "start", days };
  return { mode: "move", days };
}

export function describeReschedule(task: CalendarTask, patch: Reschedule, locale?: string): string {
  const start = patch.startDate ?? task.startDate;
  const due = patch.dueDate ?? task.dueDate;
  const span =
    start && due && start !== due ? `${shortDate(start, locale)} – ${shortDate(due, locale)}` : shortDate(due ?? start ?? "", locale);

  if (!task.startDate || !task.dueDate || (patch.startDate && patch.dueDate)) return `Moved to ${span}`;
  return patch.startDate ? `Start moved to ${span}` : `Due moved to ${span}`;
}
