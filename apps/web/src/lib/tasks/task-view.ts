type ViewTask = { id: string; title: string; brief: string };
export function filterVisibleTasks<T extends ViewTask>(tasks: T[], query: string): T[] {
  const needle = query.trim().toLocaleLowerCase();
  return tasks
    .filter((task) => `${task.title} ${task.brief}`.toLocaleLowerCase().includes(needle))
    .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}
