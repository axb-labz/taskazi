export const TASK_COLOURS = ["slate", "brown", "red", "pink", "violet", "blue", "teal", "yellow", "orange"] as const;
export type TaskColour = (typeof TASK_COLOURS)[number];

export const DEFAULT_TASK_COLOUR: TaskColour = "slate";

export const RENAMED_COLOURS: Record<string, TaskColour> = { gold: "yellow", plum: "violet", sky: "blue", lime: "teal", green: "teal" };
