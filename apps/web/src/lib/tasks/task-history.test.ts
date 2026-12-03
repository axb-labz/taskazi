import { describe, expect, it } from "vitest";
import { historyOf, whoOf } from "./task-history";

describe("task history", () => {
  it("lists the newest entry first, with who did it and what it was called", () => {
    const entries = historyOf([
      { actor: "human", kind: "created", text: "Task created", at: "2026-11-24T08:00:00.000Z" },
      { actor: "agent:Claude Code", kind: "progress", text: "Login form drafted", at: "2026-11-25T09:00:00.000Z" },
      { actor: "human", kind: "moved", text: "Moved from Ready to In progress", at: "2026-11-26T10:00:00.000Z" },
    ]);
    expect(entries.map((entry) => `${entry.who} · ${entry.label}`)).toEqual([
      "You · Moved",
      "Claude Code · Progress note",
      "You · Created",
    ]);
    expect(entries[1].text).toBe("Login form drafted");
  });

  it("keeps an unknown kind visible, under its own name", () => {
    const [entry] = historyOf([{ actor: "agent", kind: "future_kind", text: "Something new", at: "2026-11-26T10:00:00.000Z" }]);
    expect(entry).toMatchObject({ label: "future_kind", who: "Agent" });
  });

  it("gives an empty history for a card with no events", () => {
    expect(historyOf([])).toEqual([]);
  });

  it("names the actors people can read", () => {
    expect(whoOf("human")).toBe("You");
    expect(whoOf("agent")).toBe("Agent");
    expect(whoOf("agent:Codex (laptop)")).toBe("Codex (laptop)");
  });
});
