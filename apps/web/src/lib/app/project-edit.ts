import type { Project } from "../types";

export function projectChanges(item: Pick<Project, "name" | "description">, name: string, description: string) {
  const changes: Partial<Pick<Project, "name" | "description">> = {};
  if (name !== item.name) changes.name = name;
  if (description !== item.description) changes.description = description;
  return Object.keys(changes).length ? changes : undefined;
}
