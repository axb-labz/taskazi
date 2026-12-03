import { describe, expect, it } from "vitest";
import { checklistProgress, dueFor, type BoardCard } from "./board-card";

const card = (extra: Partial<BoardCard> = {}): BoardCard =>
  ({ id: "t1", title: "Card", status: "ready", priority: "normal", labels: [], ...extra }) as BoardCard;

describe("board cards", () => {
  it("counts the finished checklist items out of all of them", () => {
    expect(checklistProgress(card({ checklist: [{ checked: true }, { checked: false }, { checked: false }] }))).toEqual({
      done: 1,
      total: 3,
    });
    expect(checklistProgress(card())).toEqual({ done: 0, total: 0 });
  });

  it("shows no date when a card has none", () => {
    expect(dueFor(card(), "2026-11-26")).toEqual({ text: "", late: false });
  });

  it("does not mark finished work late", () => {
    const finished = dueFor(card({ status: "done", dueDate: "2026-11-01" }), "2026-11-26");
    expect(finished.late).toBe(false);
    expect(finished.text).toContain("Nov");
  });

  it("marks open work late once its date has passed, and never marks discarded work", () => {
    expect(dueFor(card({ dueDate: "2026-11-01" }), "2026-11-26").late).toBe(true);
    expect(dueFor(card({ status: "discarded", dueDate: "2026-11-01" }), "2026-11-26").late).toBe(false);
  });
});
