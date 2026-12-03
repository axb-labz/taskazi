import type { DescriptionNode } from "./types.js";

type TextChild = { text: string };

function validateReferenceUrl(value: unknown): asserts value is string {
  // eslint-disable-next-line no-control-regex -- control characters are refused on purpose
  if (typeof value !== "string" || value.length > 2048 || /[\u0000-\u001f\u007f]/.test(value)) throw Error("Invalid reference URL");
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw Error("Invalid reference URL");
  }
  if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) throw Error("Invalid reference URL");
}

export function validateDescription(value: unknown): asserts value is DescriptionNode[] {
  if (!Array.isArray(value) || value.length > 100) throw Error("Invalid description");
  for (const node of value) {
    if (!node || typeof node !== "object" || Array.isArray(node)) throw Error("Invalid description");
    const record = node as Record<string, unknown>;
    if (record.type === "paragraph" || record.type === "link") {
      const allowed = record.type === "link" ? ["type", "url", "children"] : ["type", "children"];
      if (Object.keys(record).some((key) => !allowed.includes(key))) throw Error("Invalid description");
      if (record.type === "link") {
        try {
          validateReferenceUrl(record.url);
        } catch {
          throw Error("Invalid description");
        }
      }
      validateTextChildren(record.children);
    } else if (record.type === "image") {
      if (Object.keys(record).some((key) => !["type", "url", "alt"].includes(key))) throw Error("Invalid description");
      try {
        validateReferenceUrl(record.url);
      } catch {
        throw Error("Invalid description");
      }
      if (
        typeof record.alt !== "string" ||
        !record.alt.trim() ||
        record.alt.length > 500 ||
        // eslint-disable-next-line no-control-regex -- control characters are refused on purpose
        /[\u0000-\u001f\u007f]/.test(record.alt) ||
        /[<>]/.test(record.alt) ||
        /javascript\s*:/i.test(record.alt) ||
        /\b[A-Za-z]:[\\/]|(?:^|[\s(])\/(?:home|Users|user|tmp|var|opt|mnt|private|root|etc)\//.test(record.alt)
      )
        throw Error("Invalid description");
    } else throw Error("Invalid description");
  }
}

function validateTextChildren(value: unknown): asserts value is TextChild[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 500) throw Error("Invalid description");
  for (const child of value) {
    if (!child || typeof child !== "object" || Array.isArray(child)) throw Error("Invalid description");
    const record = child as Record<string, unknown>;
    if (
      Object.keys(record).some((key) => key !== "text") ||
      typeof record.text !== "string" ||
      record.text.length > 10000 ||
      // eslint-disable-next-line no-control-regex -- control characters are refused on purpose
      /[\u0000-\u001f\u007f]/.test(record.text) ||
      /[<>]/.test(record.text) ||
      /javascript\s*:/i.test(record.text) ||
      /\b[A-Za-z]:[\\/]|(?:^|[\s(])\/(?:home|Users|user|tmp|var|opt|mnt|private|root|etc)\//.test(record.text)
    )
      throw Error("Invalid description");
  }
}
