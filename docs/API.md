# HTTP API and MCP tools

All routes are under `/api`. The server listens on `127.0.0.1:4179`. Handlers are in `apps/server/src/app.ts`.

## Conventions

- Requests and responses are JSON, except backups (`/api/export` returns a SQLite file, `/api/import` takes one as the raw body).
- Errors are `{ "error": "message" }`:
  - `400` invalid input, with a readable message from the domain. A field the route does not accept is named in the message: `Unknown field: <name>`.
  - `401` agent credential missing or wrong.
- `429` an agent sent more than 600 requests in a minute. The response has a `Retry-After` header with the seconds to wait.
  - `403` Host or Origin not allowed.
  - `404` not found.
  - `413` body too large.
  - `500` an internal fault. The response says nothing was changed; details are logged on the server.
- `GET` is open to the local machine. Every other method also needs the board's own origin, except agent routes, which need a bearer token.
- Every change (any method but `GET`) answers with `x-taskazi-version`, the board version it produced. A page that sees the version right after the one it had can apply a single card's answer without reading the board again.

## Board routes (browser)

| Method | Path                                | Purpose                                                                    |
| ------ | ----------------------------------- | -------------------------------------------------------------------------- |
| GET    | `/api/projects`                     | List projects                                                              |
| POST   | `/api/projects`                     | Create a project                                                           |
| PATCH  | `/api/projects/:p`                  | Rename or change the description. Both are checked before either is saved. |
| DELETE | `/api/projects/:p`                  | Delete a project and its contents                                          |
| GET    | `/api/projects/:p/tasks`            | List tasks                                                                 |
| GET    | `/api/projects/:p/search`           | Search tasks: `query`, `priority`, `label`, `status`                       |
| POST   | `/api/projects/:p/tasks`            | Create a task                                                              |
| PATCH  | `/api/projects/:p/tasks/:t`         | Edit a task's fields, or move it with `{ "status" }` alone                 |
| DELETE | `/api/projects/:p/tasks/:t`         | Delete a task                                                              |
| POST   | `/api/projects/:p/reorder`          | Set the order of one column                                                |
| POST   | `/api/projects/:p/tasks/:t/notes`   | Leave a comment on a task, body `{ "text" }`                               |
| POST   | `/api/projects/:p/tasks/:t/release` | Put in-progress work back to Ready                                         |
| POST   | `/api/projects/:p/tasks/:t/blocker` | Block a task with a reason                                                 |
| POST   | `/api/projects/:p/tasks/:t/unblock` | Clear a blocker                                                            |
| POST   | `/api/projects/:p/tasks/:t/revise`  | Send a reviewed task back with a note                                      |
| POST   | `/api/projects/:p/tasks/:t/done`    | Mark done                                                                  |
| GET    | `/api/projects/:p/canvas`           | List whiteboard items                                                      |
| GET    | `/api/projects/:p/canvas/history`   | The whiteboard's history, newest first                                     |
| POST   | `/api/projects/:p/canvas/items`     | Add an item                                                                |
| PATCH  | `/api/projects/:p/canvas/items/:id` | Change an item                                                             |
| DELETE | `/api/projects/:p/canvas/items/:id` | Remove an item                                                             |
| POST   | `/api/export`                       | Download the whole database                                                |
| POST   | `/api/import`                       | Import a backup as new projects (raw body, up to 100 MB)                   |

## Agent routes

Every route needs `Authorization: Bearer <credential>`. The credential is a workspace key from Settings → Agents, or the older per-project environment token. Agents use the same card rules as people (DOMAIN.md), and each change is recorded under the agent's key name.

| Method | Path                              | Purpose                                                                |
| ------ | --------------------------------- | ---------------------------------------------------------------------- |
| GET    | `/api/agent/projects`             | List projects                                                          |
| POST   | `/api/agent/projects`             | Create a project                                                       |
| GET    | `/api/agent/changes`              | Changes made by others since this key last looked (each reported once) |
| GET    | `/api/agent/:p/board`             | Every task in the project                                              |
| GET    | `/api/agent/:p/tasks`             | The Ready tasks, in order                                              |
| GET    | `/api/agent/:p/tasks/:t`          | Read one task                                                          |
| POST   | `/api/agent/:p/tasks`             | Create a task in To do or Ready                                        |
| PATCH  | `/api/agent/:p/tasks/:t`          | Edit a card's fields. A `status` field is refused.                     |
| POST   | `/api/agent/:p/tasks/:t/move`     | Move to any column, body `{ "status" }`                                |
| DELETE | `/api/agent/:p/tasks/:t`          | Delete a card                                                          |
| POST   | `/api/agent/:p/tasks/:t/claim`    | Start work: the card moves to In progress                              |
| POST   | `/api/agent/:p/tasks/:t/release`  | Put in-progress work back to Ready                                     |
| POST   | `/api/agent/:p/tasks/:t/update`   | Add a progress note, body `{ "text" }`                                 |
| POST   | `/api/agent/:p/tasks/:t/block`    | Report a blocker, body `{ "reason" }`                                  |
| POST   | `/api/agent/:p/tasks/:t/unblock`  | Clear a blocker                                                        |
| POST   | `/api/agent/:p/tasks/:t/submit`   | Send to review with evidence, body `{ "evidence" }`                    |
| POST   | `/api/agent/:p/tasks/:t/complete` | Mark done, body `{ "summary"? }`                                       |
| POST   | `/api/agent/:p/tasks/:t/note`     | Leave a comment on a card, body `{ "text" }`                           |
| POST   | `/api/agent/:p/tasks/:t/revise`   | Send a card in review back to Ready, body `{ "note" }`                 |
| POST   | `/api/agent/:p/reorder`           | Set a column's order, body `{ "status", "taskIds" }`                   |
| GET    | `/api/agent/:p/canvas`            | List whiteboard items                                                  |
| POST   | `/api/agent/:p/canvas/items`      | Add a whiteboard item                                                  |
| PATCH  | `/api/agent/:p/canvas/items/:id`  | Move or change a whiteboard item                                       |
| ALL    | `/api/agent/mcp`                  | MCP over Streamable HTTP for the whole workspace (see below)           |
| ALL    | `/api/agent/:p/mcp`               | The same, with a default project                                       |

## Whiteboard history (browser)

`GET /api/projects/:p/canvas/history` returns the whiteboard's changes, newest first, as `{ at, actor, kind, text }`. `actor` is `human` or `agent:<key name>`.

## Agent keys (browser)

Created and revoked from Settings. A key's token is returned once, at creation. Only a person's page may call these routes; an agent's key is refused.

| Method | Path                         | Purpose                                                   |
| ------ | ---------------------------- | --------------------------------------------------------- |
| GET    | `/api/agent-keys`            | List keys: id, name, created and revoked times            |
| POST   | `/api/agent-keys`            | Create a key, body `{ "name" }`; returns the token        |
| DELETE | `/api/agent-keys/:id`        | Revoke a key                                              |
| DELETE | `/api/agent-keys/:id/remove` | Remove a revoked key from the list; a live key is refused |

`PATCH /api/projects/:p` takes a name and a description.

`GET /api/about` returns `{ name, version, license, source }`. `source` is the link set in `TASKAZI_SOURCE_URL`, or `null`.

`GET /api/version` returns `{ "version" }`, which moves on every saved change to the board, including whiteboard changes. The web app polls it to refresh while an agent works.

## MCP

Point an MCP client at `http://127.0.0.1:4179/api/agent/mcp` with the key as a bearer token. Tools that take a project accept `projectId`; without it they use the project in the URL, and the workspace endpoint asks for one.

Tools: `list_projects`, `create_project`, `get_board`, `get_task`, `list_tasks`, `create_task`, `update_task`, `move_task`, `delete_task`, `claim_task`, `release_task`, `add_update`, `add_note`, `report_blocker`, `unblock_task`, `submit_for_review`, `complete_task`, `send_back_task`, `reorder_column`, `what_changed`, `list_canvas`, `add_canvas_item`, `update_canvas_item`.

Every tool result ends with what changed on the board since the agent last looked, when anything did.

A refusal comes back as text the agent can read (`isError: true`), not as a protocol failure. The server also sends instructions that tell the agent how to keep the board up to date.

### Stdio adapter

`npm run mcp` starts the same tools over stdio (`apps/server/src/mcp.ts`), for clients that launch a process. Its environment:

- `TASKAZI_URL` (default `http://127.0.0.1:4179`)
- `TASKAZI_AGENT_TOKEN` (a workspace key), or `TASKAZI_AGENT_PROJECT` with `TASKAZI_AGENT_<PROJECT_ID>_TOKEN`

## Environment variables

| Variable                           | Default                 | Purpose                                                                                    |
| ---------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------ |
| `TASKAZI_DB`                       | `data/taskazi.sqlite`   | SQLite file for the board. Unset, the board is `data/taskazi.sqlite` in the project folder |
| `PORT`                             | `4179`                  | API port on 127.0.0.1                                                                      |
| `TASKAZI_URL`                      | `http://127.0.0.1:4179` | Where the MCP adapter finds the API                                                        |
| `TASKAZI_AGENT_PROJECT`            | none                    | Project the MCP adapter acts for                                                           |
| `TASKAZI_AGENT_<PROJECT_ID>_TOKEN` | none                    | Agent credential for one project. Unset refuses every agent request.                       |
| `TASKAZI_AGENT_TOKEN`              | none                    | Stdio adapter: a workspace key.                                                            |
| `HOST`                             | `127.0.0.1`             | Address the API listens on. Docker sets `0.0.0.0` inside the container.                    |
| `TASKAZI_WEB_DIR`                  | none                    | Built web app to serve from the API (Docker sets it).                                      |
| `TMPDIR`                           | system temp             | Where backups are staged during import and export                                          |
