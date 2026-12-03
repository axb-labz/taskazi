import { describe, it, expect } from "vitest";
import { Board } from "../src/board.js";
import { seedDemoBoard, DEMO_AGENT } from "../src/demo.js";

describe("seedDemoBoard", () => {
  const seeded = () => {
    const board = new Board(":memory:");
    const counts = seedDemoBoard(board, new Date("2026-11-26T12:00:00Z"));
    return { board, counts };
  };
  const projectNamed = (board: Board, name: string) => board.projects.find((project) => project.name === name)!;
  const cardsOf = (board: Board, name: string) => board.tasks.filter((task) => task.projectId === projectNamed(board, name).id);

  it("creates exactly the two demonstration projects, and removes the empty starter project", () => {
    const { board, counts } = seeded();
    expect(board.projects.map((project) => project.name).sort()).toEqual(["Home and errands", "Website launch"]);
    expect(counts.projects).toBe(2);
    expect(counts.tasks).toBe(board.tasks.length);
    board.db.close();
  });

  it("gives the launch project many cards, and the casual project fewer, but still full", () => {
    const { board } = seeded();
    const launch = cardsOf(board, "Website launch").length;
    const casual = cardsOf(board, "Home and errands").length;
    expect(launch).toBeGreaterThanOrEqual(50);
    expect(casual).toBeGreaterThanOrEqual(20);
    expect(casual * 2).toBeLessThan(launch);
    board.db.close();
  });

  it("has cards in every column of the launch project, and no approval step", () => {
    const { board } = seeded();
    const statuses = new Set<string>(cardsOf(board, "Website launch").map((task) => task.status));
    for (const status of ["inbox", "ready", "in_progress", "review", "done", "discarded"]) expect(statuses.has(status)).toBe(true);
    expect(statuses.has("draft")).toBe(false);
    expect(board.tasks.some((task) => task.events.some((event) => /proposed/i.test(event.text)))).toBe(false);
    board.db.close();
  });

  it("shows a block set by a person and one set by an agent", () => {
    const { board } = seeded();
    const blocked = board.tasks.filter((task) => task.blocker);
    expect(blocked.map((task) => task.title)).toEqual(expect.arrayContaining(["Plan the webinar", "Audit page load on mobile"]));
    const byAgent = blocked.find((task) => task.title === "Audit page load on mobile");
    expect(byAgent?.events.some((event) => event.kind === "blocked" && event.actor === DEMO_AGENT)).toBe(true);
    board.db.close();
  });

  it("has a multi-week launch thread and dated personal work for the calendar", () => {
    const { board } = seeded();
    const launchPage = board.tasks.find((task) => task.title === "Build the Taskazi launch page");
    expect(launchPage).toMatchObject({ status: "in_progress", startDate: "2026-11-16", dueDate: "2026-12-10" });
    expect(launchPage?.checklist).toHaveLength(4);
    expect(launchPage?.events.some((event) => event.kind === "progress")).toBe(true);

    const dated = board.tasks.filter(
      (task) => task.projectId === projectNamed(board, "Home and errands").id && task.startDate && task.dueDate,
    );
    expect(dated.map((task) => task.title)).toEqual(expect.arrayContaining(["Sort the tax receipts", "Prep the guest room"]));
    expect(dated.length).toBeGreaterThanOrEqual(6);
    board.db.close();
  });

  it("has work an agent started, and work it sent for review with its evidence", () => {
    const { board } = seeded();
    const started = board.tasks.find((task) => task.title === "Test the canvas on tablets");
    expect(started?.status).toBe("in_progress");
    expect(started?.events.some((event) => event.kind === "claimed" && event.actor === DEMO_AGENT)).toBe(true);
    const audit = board.tasks.find((task) => task.title === "Accessibility audit of checkout");
    expect(audit?.status).toBe("review");
    expect(audit?.evidence).toMatchObject({ branch: "fix/checkout-focus" });
    board.db.close();
  });

  it("has cards an agent created itself, in To do like any other card", () => {
    const { board } = seeded();
    const created = board.tasks.find((task) => task.title === "Add cookie banner copy");
    expect(created?.status).toBe("inbox");
    expect(created?.events.find((event) => event.kind === "created")?.actor).toBe(DEMO_AGENT);
    board.db.close();
  });

  it("leaves remarks from people and from agents on cards", () => {
    const { board } = seeded();
    const actors = new Set(board.tasks.flatMap((task) => task.events.filter((event) => event.kind === "note").map((event) => event.actor)));
    expect(actors).toEqual(new Set(["human", DEMO_AGENT, "agent:Codex"]));
    board.db.close();
  });

  it("records the whiteboard's history under both the person and the agent", () => {
    const { board, counts } = seeded();
    const history = board.listCanvasHistory(projectNamed(board, "Website launch").id);
    expect(counts.canvasItems).toBeGreaterThan(0);
    expect(new Set(history.map((entry) => entry.actor))).toEqual(new Set(["human", DEMO_AGENT]));
    expect(board.listCanvas(projectNamed(board, "Website launch").id).filter((item) => item.kind === "task")).toHaveLength(2);
    board.db.close();
  });
});
