export type LoadScope = "all" | "tasks" | "canvas";

export function scopeOf(method: string, url: string): LoadScope {
  if (url.includes("/canvas")) return "canvas";
  if (/^\/api\/projects\/[^/]+\/(tasks|reorder)/.test(url)) return method === "DELETE" ? "all" : "tasks";
  return "all";
}
