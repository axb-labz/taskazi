import { boardColumnOf, type BoardColumn } from "./task-list";

const PHRASES: ReadonlyArray<readonly [BoardColumn, string]> = [
  ["inbox", "to do"],
  ["ready", "ready"],
  ["in_progress", "in progress"],
  ["review", "in review"],
  ["blocked", "blocked"],
  ["done", "done"],
];

function joinParts(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

export function boardSummary(tasks: ReadonlyArray<{ status: string; blocker?: string }>): string {
  const counts = new Map<BoardColumn, number>();
  for (const task of tasks) {
    const column = boardColumnOf(task);
    counts.set(column, (counts.get(column) ?? 0) + 1);
  }
  const parts = PHRASES.filter(([column]) => (counts.get(column) ?? 0) > 0).map(([column, phrase]) => `${counts.get(column)} ${phrase}`);
  if (!parts.length) return "No tasks yet.";
  return `We have ${joinParts(parts)}.`;
}
