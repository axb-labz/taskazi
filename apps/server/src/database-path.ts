import { fileURLToPath } from "node:url";

export function databasePath(env: Record<string, string | undefined> = process.env): string {
  return env.TASKAZI_DB || fileURLToPath(new URL("../../../data/taskazi.sqlite", import.meta.url));
}
