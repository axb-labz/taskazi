export function sanitizeText(text: string) {
  return text
    .replace(/\b[A-Za-z]:[\\/](?:[^\s<>:"|?*;,]*[^\s<>:"|?*;,.])+/g, "[local path]")
    .replace(/\/(?:home|Users|user|tmp|var|opt|mnt|private|root|etc)(?:\/[^\s<>"|?*;,]*[^\s<>"|?*;,.])+/g, "[local path]")
    .replace(/\b(?:api[_-]?key|access[_-]?token|token|secret|password)\s*[:=]\s*[^\s,;]+/gi, "[redacted credential]")
    .replace(/\b(?:sk|ghp|github_pat|xox[baprs])[-_][_A-Za-z0-9-]{8,}/gi, "[redacted token]");
}

export function sanitizeValue(value: unknown): unknown {
  if (typeof value === "string") return sanitizeText(value);
  if (Array.isArray(value)) return value.map((item) => sanitizeValue(item));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sanitizeValue(item)]));
  return value;
}
