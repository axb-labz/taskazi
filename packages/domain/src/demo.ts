import type { Board } from "./board.js";
import { STICKY_PALETTE } from "./canvas.js";
import { HOME_AND_ERRANDS, WEBSITE_LAUNCH, type DemoActor, type DemoCard, type DemoProject } from "./demo-data.js";

export const DEMO_AGENT = "agent:Claude Code";
const DEMO_REVIEWER = "agent:Codex";
const DEFAULT_PROJECT = "My Taskazi board";

export function seedDemoBoard(board: Board, today = new Date()): { projects: number; tasks: number; canvasItems: number } {
  const day = (offset: number) => {
    const date = new Date(today);
    date.setDate(date.getDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const website = seedProject(board, WEBSITE_LAUNCH, day);
  seedProject(board, HOME_AND_ERRANDS, day);
  const starter = board.projects.find((project) => project.name === DEFAULT_PROJECT);
  if (starter) board.deleteProject(starter.id);
  seedWhiteboard(board, website);
  return { projects: board.projects.length, tasks: board.tasks.length, canvasItems: board.listCanvas(website).length };
}

function seedProject(board: Board, demo: DemoProject, day: (offset: number) => string): string {
  const projectId = board.createProject(demo.name, demo.description).id;
  for (const card of demo.cards) seedCard(board, projectId, card, day);
  return projectId;
}

const actorOf = (who: DemoActor | "reviewer" | undefined): string =>
  who === "agent" ? DEMO_AGENT : who === "reviewer" ? DEMO_REVIEWER : "human";

function seedCard(board: Board, projectId: string, card: DemoCard, day: (offset: number) => string): void {
  const by = actorOf(card.by);
  const open = card.column === "inbox" || card.column === "discarded" ? "inbox" : "ready";
  const task = board.createTask(
    projectId,
    {
      title: card.title,
      status: open,
      brief: card.brief,
      priority: card.priority,
      color: card.color,
      startDate: card.start === undefined ? undefined : day(card.start),
      dueDate: card.due === undefined ? undefined : day(card.due),
      labels: card.labels,
      checklist: card.checklist,
    },
    by,
  );
  if (card.column === "in_progress" || card.column === "review") board.claim(projectId, task.id, by);
  if (card.column === "review") board.submit(projectId, task.id, card.evidence ?? { summary: "Ready for a look." }, by);
  if (card.column === "done") board.markDone(projectId, task.id, by);
  if (card.column === "discarded") board.move(projectId, task.id, "discarded", by);
  for (const text of card.updates ?? []) board.update(projectId, task.id, text, DEMO_AGENT);
  if (card.blocked && card.column !== "done" && card.column !== "discarded") {
    if (card.blocked.by === "agent") board.block(projectId, task.id, card.blocked.reason, DEMO_AGENT);
    else board.setBlocker(projectId, task.id, card.blocked.reason, "human");
  }
  for (const note of card.comments ?? []) board.addNote(projectId, task.id, note.text, actorOf(note.by));
}

function seedWhiteboard(board: Board, projectId: string): void {
  const person = "human";
  const notes = [
    ["Mon", "Message locked"],
    ["Tue", "Beta feedback"],
    ["Wed", "Demo video"],
    ["Thu", "Changelog live"],
    ["Fri", "Announce + listen"],
  ];
  board.createCanvasItem(projectId, { kind: "text", x: 60, y: 40, w: 300, h: 50, text: "<b>Launch week</b>" }, person);
  notes.forEach(([dayName, label], index) =>
    board.createCanvasItem(
      projectId,
      {
        kind: "sticky",
        x: 60 + index * 190,
        y: 110,
        w: 170,
        h: 110,
        text: `<div>${dayName}</div><div>${label}</div>`,
        color: STICKY_PALETTE[index],
      },
      person,
    ),
  );
  for (let index = 0; index < 4; index++)
    board.createCanvasItem(
      projectId,
      { kind: "shape", shape: "rect", x: 232 + index * 190, y: 260, w: 120, h: 60, color: "#246b58" },
      person,
    );
  board.createCanvasItem(
    projectId,
    { kind: "shape", shape: "rect", x: 60, y: 360, w: 300, h: 200, text: "Open risks", fill: "#fff6e5", color: "#b7791f" },
    person,
  );
  board.createCanvasItem(
    projectId,
    { kind: "shape", shape: "ellipse", x: 430, y: 360, w: 300, h: 200, text: "Owners", fill: "#e8f3ff", color: "#3b5bdb" },
    person,
  );
  const pricing = board.tasks.find((task) => task.projectId === projectId && task.title === "Build the pricing page");
  if (pricing) board.createCanvasItem(projectId, { kind: "task", x: 60, y: 600, w: 260, h: 80, taskId: pricing.id }, person);
  const launchPage = board.tasks.find((task) => task.projectId === projectId && task.title === "Build the Taskazi launch page");
  if (launchPage) board.createCanvasItem(projectId, { kind: "task", x: 350, y: 600, w: 300, h: 80, taskId: launchPage.id }, DEMO_AGENT);
  board.createCanvasItem(
    projectId,
    {
      kind: "sticky",
      x: 700,
      y: 600,
      w: 190,
      h: 110,
      text: "<div>Review</div><div>Check the plans table + mobile flow</div>",
      color: STICKY_PALETTE[4],
    },
    DEMO_AGENT,
  );
}
