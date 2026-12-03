export const PRIORITY_LEVELS = ["low", "normal", "high", "urgent"] as const;

export function priorityLabel(level: string): string {
  return level.charAt(0).toUpperCase() + level.slice(1);
}
