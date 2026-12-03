import { DEFAULT_TASK_COLOUR, TASK_COLOURS } from "../../../../../packages/domain/src/colours";

export const COLOUR_KEYS = TASK_COLOURS;
const HUE_NAMES: readonly string[] = [...COLOUR_KEYS, "green"];
type ColourKey = (typeof COLOUR_KEYS)[number];

export const DEFAULT_COLOUR: ColourKey = DEFAULT_TASK_COLOUR;

export const COLOUR_OPTIONS: { key: ColourKey; label: string }[] = [
  { key: "slate", label: "Slate" },
  { key: "brown", label: "Brown" },
  { key: "red", label: "Red" },
  { key: "pink", label: "Pink" },
  { key: "violet", label: "Violet" },
  { key: "blue", label: "Blue" },
  { key: "teal", label: "Teal" },
  { key: "yellow", label: "Yellow" },
  { key: "orange", label: "Orange" },
];

const STATUS_HUE: Record<string, string> = {
  inbox: "slate",
  ready: "blue",
  in_progress: "teal",
  blocked: "red",
  review: "yellow",
  done: "green",
  discarded: "slate",
};

export function colourVar(key: string | null | undefined): string {
  return `var(--tz-hue-${HUE_NAMES.includes(key as string) ? key : DEFAULT_COLOUR})`;
}

export function statusColourVar(status: string): string {
  return colourVar(STATUS_HUE[status] ?? DEFAULT_COLOUR);
}

export function colourLabel(key: string | null | undefined): string {
  return COLOUR_OPTIONS.find((option) => option.key === key)?.label ?? COLOUR_OPTIONS[0].label;
}

export function filterByColour<T extends { color?: string | null }>(tasks: T[], filter: string): T[] {
  if (filter === "all") return tasks;
  return tasks.filter((task) => task.color === filter);
}

export const COLOUR_CHOICES = COLOUR_OPTIONS.map((option) => ({ key: option.key, label: option.label, tone: colourVar(option.key) }));
