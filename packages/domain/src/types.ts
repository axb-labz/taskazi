import type { TaskColour } from "./colours.js";

export type Status = "inbox" | "ready" | "in_progress" | "review" | "done" | "discarded";

export type ChecklistState = "todo" | "doing" | "done";

export type ChecklistItem = { id: string; text: string; state: ChecklistState; checked: boolean };
export type ChecklistInput = string | { id?: string; text: string; state?: ChecklistState; checked?: boolean };

type TextChild = { text: string };
export type DescriptionNode =
  | { type: "paragraph"; children: TextChild[] }
  | { type: "link"; url: string; children: TextChild[] }
  | { type: "image"; url: string; alt: string };

export type ActivityEvent = { actor: string; kind: string; text: string; at: string };

export type Task = {
  id: string;
  projectId: string;
  title: string;
  brief: string;
  priority: "low" | "normal" | "high" | "urgent";
  color: TaskColour;
  dueDate?: string;
  startDate?: string;
  labels: string[];
  checklist: ChecklistItem[];
  description?: DescriptionNode[];
  status: Status;
  position: number;
  blocker?: string;
  events: ActivityEvent[];
  evidence?: unknown;
};

export type Project = { id: string; name: string; description: string };

export type AgentKey = { id: string; name: string; createdAt: string; revokedAt?: string };

export type AgentPrincipal = { actor: string; keyId?: string };

export type BoardChange = { at: string; by: string; project: string; subject: string; kind: string; text: string };

export type CanvasHistoryEntry = { at: string; actor: string; kind: string; text: string };
