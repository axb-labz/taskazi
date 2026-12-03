import { describe, expect, it } from "vitest";
import { boardSummary } from "./board-summary";

describe("boardSummary", () => {
  it("says how many tasks are in each column, in board order", () => {
    const tasks = [
      { status: "in_progress" },
      { status: "inbox" },
      { status: "inbox" },
      { status: "ready" },
      { status: "inbox", blocker: "waiting" },
      { status: "done" },
    ];
    expect(boardSummary(tasks)).toBe("We have 2 to do, 1 ready, 1 in progress, 1 blocked and 1 done.");
  });

  it("leaves out empty columns and discarded tasks", () => {
    expect(boardSummary([{ status: "ready" }, { status: "discarded" }])).toBe("We have 1 ready.");
  });

  it("joins two parts with and, and says so when there is nothing", () => {
    expect(boardSummary([{ status: "inbox" }, { status: "done" }])).toBe("We have 1 to do and 1 done.");
    expect(boardSummary([])).toBe("No tasks yet.");
  });
});
