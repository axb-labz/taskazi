import { describe, expect, it } from "vitest";
import { sanitizeText } from "../src/sanitize.js";

describe("sanitizeText", () => {
  it("hides a local file path and keeps the words after it", () => {
    expect(sanitizeText("Edited /home/u/app/index.ts and then ran the tests")).toBe("Edited [local path] and then ran the tests");
  });

  it("hides a path at the end of a sentence without hiding the full stop", () => {
    expect(sanitizeText("Changed /Users/me/notes/plan.md.")).toBe("Changed [local path].");
  });

  it("hides a Windows path and keeps the words after it", () => {
    expect(sanitizeText("Opened C:\\work\\report.docx and saved it")).toBe("Opened [local path] and saved it");
  });

  it("still hides a credential-looking value", () => {
    expect(sanitizeText("Used token=abc123 for the call")).toBe("Used [redacted credential] for the call");
  });
});
