export function agentUrl(origin: string): string {
  return `${origin.replace(/\/$/, "")}/api/agent/mcp`;
}

export function claudeCodeCommand(url: string, token: string): string {
  return `claude mcp add --transport http taskazi ${url} --header "Authorization: Bearer ${token}"`;
}

export function codexCommands(url: string, token: string): string {
  return [`export TASKAZI_KEY="${token}"`, `codex mcp add taskazi --url ${url} --bearer-token-env-var TASKAZI_KEY`].join("\n");
}

export function genericMcpJson(url: string, token: string): string {
  return JSON.stringify({ mcpServers: { taskazi: { type: "http", url, headers: { Authorization: `Bearer ${token}` } } } }, null, 2);
}

export const PROJECT_BRIEF = [
  "## Track work on the Taskazi board",
  "",
  "This project's work is tracked on a Taskazi board that the person I work with can see and change.",
  "",
  "- Start: call list_projects and pick this project. Ask if it is unclear. Call get_board to see whether a card already covers the work.",
  "- Before changing code: create_task for the work (or use the existing card), then claim_task so the board shows it in progress.",
  "- While working: add_update with what changed and what comes next. Leave comments for the person or another agent with add_note.",
  "- If blocked: report_blocker with the reason, then stop and say so.",
  "- When finished: complete_task with a short summary, or submit_for_review with the summary, branch and tests when a person should look first.",
  "- Delete a card only when the person asks you to.",
].join("\n");
