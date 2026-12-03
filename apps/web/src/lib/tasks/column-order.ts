export function columnOrder(tasks: { id: string; status: string }[], status: string, ordered: string[]): string[] {
  const ids = tasks.filter((item) => item.status === status).map((item) => item.id);
  return [...ordered.filter((id) => ids.includes(id)), ...ids.filter((id) => !ordered.includes(id))];
}
