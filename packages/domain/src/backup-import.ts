import { randomUUID } from "node:crypto";
import { validateDescription } from "./descriptions.js";
import { LIMITS, normalizeProjectDescription, optionalText, textList } from "./input.js";
import { sanitizeText, sanitizeValue } from "./sanitize.js";
import { colourOrDefault, normalizeChecklist, validDate } from "./task-shape.js";
import type { ChecklistItem, DescriptionNode, Project, Status, Task } from "./types.js";
import { BOARD_STATUSES } from "./task-shape.js";

export type ImportPlan = {
  projects: Project[];
  tasks: Task[];
  skipped: string[];

  projectIds: Map<string, string>;
  taskIds: Map<string, string>;
};

export function planImport(source: { projects: Project[]; tasks: Task[] }): ImportPlan {
  const skipped: string[] = [];
  const projectIds = new Map<string, string>();
  const projects: Project[] = source.projects.map((project) => {
    const id = `p_${randomUUID().slice(0, 8)}`;
    projectIds.set(project.id, id);
    let description = "";
    try {
      description = normalizeProjectDescription(project.description);
    } catch {
      skipped.push(`The description of "${project.name}" could not be read and was left out.`);
    }
    return { id, name: `${project.name} (imported)`.slice(0, 80), description };
  });

  const taskIds = new Map<string, string>(source.tasks.map((task) => [task.id, `t_${randomUUID().slice(0, 8)}`]));
  const tasks: Task[] = [];
  for (const task of source.tasks) {
    const projectId = projectIds.get(task.projectId);
    const title = task.title.trim();
    if (!projectId) continue;
    if (!title) {
      skipped.push(`A task without a title (${task.id}) was left out.`);
      continue;
    }
    const id = taskIds.get(task.id)!;

    let description: DescriptionNode[] = [];
    try {
      validateDescription(task.description ?? []);
      description = task.description ?? [];
    } catch {
      skipped.push(`The notes on "${title}" could not be read and were left out.`);
    }
    let checklist: ChecklistItem[] = [];
    try {
      checklist = normalizeChecklist(task.checklist);
    } catch {
      skipped.push(`The checklist on "${title}" could not be read and was left out.`);
    }

    const status: Status = task.status;
    const openWork = !(["done", "discarded"] as string[]).includes(status);
    const startDate = task.startDate && validDate(task.startDate) ? task.startDate : undefined;
    const dueDate = task.dueDate && validDate(task.dueDate) ? task.dueDate : undefined;
    const datesInOrder = !(startDate && dueDate && startDate > dueDate);

    let brief: string, labels: string[];
    try {
      brief = optionalText(task.brief, "Brief", LIMITS.brief);
      labels = textList(task.labels, "Labels", LIMITS.labels);
    } catch (error) {
      skipped.push(`"${title}" was left out: ${(error as Error).message}`);
      continue;
    }
    tasks.push({
      id,
      projectId,
      title,
      brief,
      priority: ["low", "normal", "high", "urgent"].includes(task.priority) ? task.priority : "normal",
      color: colourOrDefault(task.color),
      dueDate: datesInOrder ? dueDate : undefined,
      startDate: datesInOrder ? startDate : undefined,
      labels,
      checklist,
      description,
      status: BOARD_STATUSES.includes(status) ? status : "inbox",
      position: task.position,
      blocker: task.blocker && openWork ? sanitizeText(task.blocker) : undefined,
      events: task.events.map((event) => ({ actor: event.actor, kind: event.kind, text: sanitizeText(event.text), at: event.at })),
      evidence: task.evidence === undefined ? undefined : sanitizeValue(task.evidence),
    });
  }

  return { projects, tasks, skipped, projectIds, taskIds };
}
