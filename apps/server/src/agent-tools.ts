import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export type AgentCall = (method: string, path: string, body?: unknown) => Promise<unknown>;

export const AGENT_INSTRUCTIONS = [
  "Taskazi is the board a person uses to plan and track work. You use the same board, with the same cards and columns. Keep it in step with what you do.",
  "Before you start a piece of work, call list_projects to find its project, then create_task for it (or check get_board for an existing card).",
  "Call claim_task when you start on a card, so the board shows it is in progress. Post progress with add_update, and leave comments for a person or another agent with add_note.",
  "If you are blocked, call report_blocker with the reason. When the work is done, call complete_task with a short summary. Call submit_for_review when a person should look first.",
  "Anything a person or another agent changed since your last call comes at the end of your results. Read it before you act on a card.",
  "Delete a card only when the person asked you to; your client asks them before the call goes through.",
].join(" ");

const KINDS = ["sticky", "text", "shape", "task"] as const;

const DEFAULT_SIZE: Record<(typeof KINDS)[number], { w: number; h: number }> = {
  sticky: { w: 200, h: 160 },
  text: { w: 240, h: 60 },
  shape: { w: 160, h: 120 },
  task: { w: 240, h: 80 },
};

type Result = { content: { type: "text"; text: string }[]; isError?: boolean };

type Change = { by: string; project: string; subject: string; kind: string; text: string };

function describeChanges(changes: Change[]): string {
  return [
    "Changed on the board since your last call (not by you):",
    ...changes.map((change) => `- ${change.by}, ${change.kind}, "${change.subject}" in ${change.project}: ${change.text}`),
  ].join("\n");
}

function ok(value: unknown): Result {
  return { content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] };
}

function failed(error: unknown): Result {
  return { isError: true, content: [{ type: "text", text: error instanceof Error ? error.message : "Taskazi request failed" }] };
}

async function runSafely(run: () => Promise<unknown>): Promise<Result> {
  try {
    return ok(await run());
  } catch (error) {
    return failed(error);
  }
}

const optionalProject = z
  .string()
  .optional()
  .describe("The project id. Call list_projects to see the ids. Can be left out when the connection names one.");

const taskFields = {
  title: z.string().describe("A short title for the card"),
  brief: z.string().optional().describe("What the work is and why"),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
  labels: z.array(z.string()).optional(),
  dueDate: z.string().optional().describe("YYYY-MM-DD"),
  startDate: z.string().optional().describe("YYYY-MM-DD"),
};

export function registerAgentTools(server: McpServer, options: { call: AgentCall; defaultProject?: string }) {
  const { call, defaultProject } = options;
  const root = (projectId?: string) => {
    const id = projectId ?? defaultProject;
    if (!id) throw Error("Pass projectId. Call list_projects to see the projects this agent can use.");
    return `/api/agent/${encodeURIComponent(id)}`;
  };
  const task = (taskId: string) => encodeURIComponent(taskId);

  const answer = async (run: () => Promise<unknown>): Promise<Result> => {
    const result = await runSafely(run);
    try {
      const changes = (await call("GET", "/api/agent/changes")) as Change[];
      if (!changes.length) return result;
      return { ...result, content: [...result.content, { type: "text", text: describeChanges(changes) }] };
    } catch {
      return result;
    }
  };

  server.registerTool(
    "what_changed",
    {
      description: "What people and other agents changed on the board since your last call. Every other tool reports these too.",
      inputSchema: {},
    },
    () =>
      runSafely(async () => {
        const changes = (await call("GET", "/api/agent/changes")) as Change[];
        return changes.length ? describeChanges(changes) : "Nothing has changed on the board since your last call.";
      }),
  );

  server.registerTool(
    "list_projects",
    {
      description: "List the projects on this board.",
      inputSchema: {},
    },
    () => answer(() => call("GET", "/api/agent/projects")),
  );

  server.registerTool(
    "create_project",
    {
      description: "Create a project for a new piece of work.",
      inputSchema: { name: z.string(), description: z.string().optional() },
    },
    (args) => answer(() => call("POST", "/api/agent/projects", args)),
  );

  server.registerTool(
    "get_board",
    { description: "Every task in the project, grouped by its status, with its history.", inputSchema: { projectId: optionalProject } },
    (args) => answer(() => call("GET", `${root(args.projectId)}/board`)),
  );

  server.registerTool(
    "get_task",
    {
      description: "Read one task: its brief, checklist, blocker and history.",
      inputSchema: { taskId: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("GET", `${root(args.projectId)}/tasks/${task(args.taskId)}`)),
  );

  server.registerTool(
    "list_tasks",
    {
      description: "The Ready tasks, in order.",
      inputSchema: { projectId: optionalProject },
    },
    (args) => answer(() => call("GET", `${root(args.projectId)}/tasks`)),
  );

  server.registerTool(
    "create_task",
    {
      description: "Add a task to the project's To do column, or to Ready when the work can start now.",
      inputSchema: {
        ...taskFields,
        status: z.enum(["inbox", "ready"]).optional().describe("inbox = To do (default), ready = Ready"),
        projectId: optionalProject,
      },
    },
    (args) => {
      const { projectId, ...fields } = args;
      return answer(() => call("POST", `${root(projectId)}/tasks`, fields));
    },
  );

  server.registerTool(
    "update_task",
    {
      description: "Change a task's text, dates, labels or priority. A person's blocker is untouched.",
      inputSchema: {
        taskId: z.string(),
        ...Object.fromEntries(Object.entries(taskFields).map(([key, schema]) => [key, schema.optional()])),
        projectId: optionalProject,
      },
    },
    (args) => {
      const { taskId, projectId, ...fields } = args;
      return answer(() => call("PATCH", `${root(projectId)}/tasks/${task(taskId)}`, fields));
    },
  );

  server.registerTool(
    "move_task",
    {
      description: "Move a card to any column: To do, Ready, In progress, Review, Done or Discarded.",
      inputSchema: {
        taskId: z.string(),
        status: z.enum(["inbox", "ready", "in_progress", "review", "done", "discarded"]),
        projectId: optionalProject,
      },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/move`, { status: args.status })),
  );

  server.registerTool(
    "claim_task",
    {
      description: "Start work on a card. It moves to In progress, and the history names you as the one working on it.",
      inputSchema: { taskId: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/claim`, {})),
  );

  server.registerTool(
    "release_task",
    {
      description: "Stop working on a card you started and put it back in Ready.",
      inputSchema: { taskId: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/release`, {})),
  );

  server.registerTool(
    "add_update",
    {
      description: "Add a progress note to a card.",
      inputSchema: { taskId: z.string(), text: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/update`, { text: args.text })),
  );

  server.registerTool(
    "add_note",
    {
      description: "Leave a comment on a card for a person or another agent to read. Use it for comments that are not progress.",
      inputSchema: { taskId: z.string(), text: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/note`, { text: args.text })),
  );

  server.registerTool(
    "report_blocker",
    {
      description: "Say why a card cannot go on. The card moves to To do with the reason shown on it, until someone clears the block.",
      inputSchema: { taskId: z.string(), reason: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/block`, { reason: args.reason })),
  );

  server.registerTool(
    "unblock_task",
    {
      description: "Clear the block on a card, once the reason for it is dealt with. The card goes back to Ready.",
      inputSchema: { taskId: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/unblock`, {})),
  );

  server.registerTool(
    "submit_for_review",
    {
      description: "Send a card to Review with a summary, the branch or PR, and the tests you ran.",
      inputSchema: {
        taskId: z.string(),
        evidence: z.object({
          summary: z.string(),
          branch: z.string().optional(),
          tests: z.object({ status: z.enum(["passed", "failed", "not_run"]), details: z.string() }).optional(),
        }),
        projectId: optionalProject,
      },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/submit`, { evidence: args.evidence })),
  );

  server.registerTool(
    "complete_task",
    {
      description: "Mark a card done. Add a short summary of what was finished.",
      inputSchema: { taskId: z.string(), summary: z.string().optional(), projectId: optionalProject },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/complete`, { summary: args.summary })),
  );

  server.registerTool(
    "delete_task",
    {
      description: "Delete a card from the board. This cannot be undone.",
      inputSchema: { taskId: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("DELETE", `${root(args.projectId)}/tasks/${task(args.taskId)}`)),
  );

  server.registerTool(
    "send_back_task",
    {
      description: "Send a card that is in review back to Ready, with a note on what to change.",
      inputSchema: { taskId: z.string(), note: z.string(), projectId: optionalProject },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/tasks/${task(args.taskId)}/revise`, { note: args.note })),
  );

  server.registerTool(
    "reorder_column",
    {
      description: "Set the order of one column. Give every task in that column, in the order you want them.",
      inputSchema: {
        status: z.enum(["inbox", "ready", "in_progress", "review", "done", "discarded"]),
        taskIds: z.array(z.string()),
        projectId: optionalProject,
      },
    },
    (args) => answer(() => call("POST", `${root(args.projectId)}/reorder`, { status: args.status, taskIds: args.taskIds })),
  );

  server.registerTool(
    "list_canvas",
    { description: "The notes, shapes and task cards on the project's whiteboard.", inputSchema: { projectId: optionalProject } },
    (args) => answer(() => call("GET", `${root(args.projectId)}/canvas`)),
  );

  server.registerTool(
    "add_canvas_item",
    {
      description:
        "Add a sticky note, text, shape or task card to the whiteboard. Without x and y it goes to the right of the existing items. Images are not supported here.",
      inputSchema: {
        kind: z.enum(KINDS),
        text: z.string().optional(),
        color: z.string().optional().describe("Sticky notes use a preset colour, e.g. #fff1a8"),
        shape: z.enum(["rect", "ellipse", "line", "arrow"]).optional(),
        taskId: z.string().optional().describe("Required for a task card: the task it shows"),
        x: z.number().optional(),
        y: z.number().optional(),
        w: z.number().optional(),
        h: z.number().optional(),
        projectId: optionalProject,
      },
    },
    (args) =>
      answer(async () => {
        const { projectId, x, y, w, h, ...fields } = args;
        const size = DEFAULT_SIZE[args.kind];
        const place = x !== undefined && y !== undefined ? { x, y } : await nextSpot(`${root(projectId)}/canvas`);
        return call("POST", `${root(projectId)}/canvas/items`, { ...fields, ...place, w: w ?? size.w, h: h ?? size.h });
      }),
  );

  server.registerTool(
    "update_canvas_item",
    {
      description: "Move, resize or re-word a whiteboard item. Items cannot be deleted by an agent.",
      inputSchema: {
        itemId: z.string(),
        text: z.string().optional(),
        x: z.number().optional(),
        y: z.number().optional(),
        w: z.number().optional(),
        h: z.number().optional(),
        color: z.string().optional(),
        projectId: optionalProject,
      },
    },
    (args) => {
      const { itemId, projectId, ...patch } = args;
      return answer(() => call("PATCH", `${root(projectId)}/canvas/items/${encodeURIComponent(itemId)}`, patch));
    },
  );

  async function nextSpot(canvasPath: string): Promise<{ x: number; y: number }> {
    const items = (await call("GET", canvasPath)) as { x: number; y: number; w: number }[];
    if (!items.length) return { x: 80, y: 80 };
    return {
      x: Math.max(...items.map((item) => item.x + item.w)) + 40,
      y: Math.min(...items.map((item) => item.y)),
    };
  }
}
