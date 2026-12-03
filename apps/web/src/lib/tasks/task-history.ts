import type { Task } from "../types";

export type HistoryEntry = { kind: string; label: string; who: string; text: string; at: string };

const LABELS: Record<string, string> = {
  created: "Created",
  edited: "Edited",
  moved: "Moved",
  claimed: "Started",
  progress: "Progress note",
  note: "Comment",
  blocked: "Blocked",
  unblocked: "Unblocked",
  released: "Released",
  submitted: "Submitted for review",
  revision: "Sent back",
  discarded: "Discarded",
  done: "Completed",
  reordered: "Reordered",
  checklist_reordered: "Checklist reordered",
};

export function whoOf(actor: string): string {
  if (actor === "human") return "You";
  if (actor === "agent") return "Agent";
  return actor.startsWith("agent:") ? actor.slice("agent:".length) : actor;
}

export function historyOf(events: Task["events"]): HistoryEntry[] {
  return events
    .map((event) => ({
      kind: event.kind,
      label: LABELS[event.kind] ?? event.kind,
      who: whoOf(event.actor),
      text: event.text,
      at: event.at,
    }))
    .reverse();
}
