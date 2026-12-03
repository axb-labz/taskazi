const PRIORITIES = ["low", "normal", "high", "urgent"] as const;

export const LIMITS = {
  title: 200,
  brief: 5000,
  labels: { items: 20, length: 40 },
  reason: 500,
  note: 500,
  comment: 2000,
} as const;

export function requireText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw Error(`${label} must be text`);
  const trimmed = value.trim();
  if (!trimmed) throw Error(`${label} is required`);
  if (trimmed.length > max) throw Error(`${label} must be ${max} characters or fewer`);
  return trimmed;
}

export function optionalText(value: unknown, label: string, max: number): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw Error(`${label} must be text`);
  if (value.length > max) throw Error(`${label} must be ${max} characters or fewer`);
  return value.trim();
}

export function textList(value: unknown, label: string, limits: { items: number; length: number }): string[] {
  if (!Array.isArray(value) || value.length > limits.items) throw Error(`${label} must be a list of up to ${limits.items} entries`);
  return value.map((item) => requireText(item, label, limits.length));
}

export function rejectUnknown(data: unknown, allowed: readonly string[]): void {
  if (!data || typeof data !== "object" || Array.isArray(data)) throw Error("Expected an object");
  const extra = Object.keys(data).find((key) => !allowed.includes(key));
  if (extra) throw Error(`Unknown field: ${extra}`);
}

export function requirePriority(value: unknown): (typeof PRIORITIES)[number] {
  if (typeof value !== "string" || !(PRIORITIES as readonly string[]).includes(value)) throw Error("Invalid priority");
  return value as (typeof PRIORITIES)[number];
}

const PROJECT_DESCRIPTION_MAX = 280;

export function normalizeProjectDescription(value: unknown) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw Error("Project description must be text");
  const trimmed = value.trim();
  if (trimmed.length > PROJECT_DESCRIPTION_MAX) throw Error(`Project description must be ${PROJECT_DESCRIPTION_MAX} characters or fewer`);
  return trimmed;
}
