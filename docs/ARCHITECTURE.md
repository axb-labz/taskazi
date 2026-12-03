# Architecture

## Packages

```
packages/domain/src/   the board: rules, persistence, canvas, backups, colours, rich text
apps/server/src/       Fastify API (app.ts), process entry (index.ts), agent tools (agent-tools.ts), stdio adapter (mcp.ts) and its HTTP client (agent-client.ts)
apps/web/src/          Svelte 5 web app: App.svelte, pages/, components/, lib/, styles/
```

- The **domain** is plain TypeScript with no HTTP or UI code. Every rule that changes a task lives in the `Board` layers (`board-store.ts`, `board-tasks.ts`, `board-agents.ts`, `board.ts`). The server and the MCP adapter both call `Board`; neither writes SQL for tasks.
- The **server** turns HTTP requests into `Board` calls and back into JSON. It checks who is calling and what they may send, and it maps errors to status codes.
- The **web app** talks only to `/api`. In development Vite proxies `/api` to the API on port 4179.

## Data flow

```
browser ──/api──▶ Fastify (app.ts) ──▶ Board (domain) ──▶ SQLite file (TASKAZI_DB, or data/taskazi.sqlite)
agent   ──/api/agent/...──▶ same, with a workspace key or project token
agent   ──/api/agent/mcp──▶ MCP over HTTP (agent-tools.ts) ──in-process──▶ the same routes
agent   ──stdio──▶ MCP adapter (mcp.ts, agent-tools.ts) ──HTTP──▶ /api/agent/...
```

## Persistence

The whole board is one SQLite file. Tables:

| Table               | Holds                                                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `projects`          | id, name, description                                                                                                       |
| `tasks`             | every task field except activity                                                                                            |
| `activity`          | the task history, append-only                                                                                               |
| `canvas_items`      | whiteboard items, one row each                                                                                              |
| `state`             | a single row with the saved-change `version`                                                                                |
| `agent_keys`        | workspace agent keys: name, SHA-256 hash of the token, created and revoked times, and the activity mark for the change feed |
| `canvas_log`        | the whiteboard's history: who added, changed or removed each item, and when                                                 |
| `schema_migrations` | records the one-time import from the old JSON snapshot                                                                      |

Writes:

1. `Board` changes its in-memory copy of the board.
2. `save()` opens a `BEGIN IMMEDIATE` transaction and compares the stored version with the version this process last saw. A difference means another process saved; the change is refused with `StaleBoardError`.
3. `writeChanges` (persistence.ts) compares each task with what was last written (two signatures per task: row and activity count) and writes only the rows that differ. Removals run first, children before parents.
4. The version is incremented, and the transaction commits.

Guarded methods (`GUARDED_METHODS` in board.ts) reload the board from the tables after any failure, and retry once after a stale-version error. A rejected change therefore never leaves partial state behind.

Reads go through `loadBoard`, which reads projects, tasks and activity in a single snapshot, using a fixed number of queries regardless of board size.

Schema changes are additive and idempotent (`ensureSchema` in schema.ts). The legacy JSON snapshot from early versions is imported once, inside the same transaction as the schema work. After that import the old payload is cleared, which makes the upgrade one-way: older builds cannot open the file.

## Web app

- `lib/app/workspace.ts` owns the data the page shows (projects, the open project's cards and whiteboard) and every request that loads or changes it. It reads only what a change can alter, and applies a single card's answer without a reload when nothing else changed.
- `App.svelte` owns the page's own state (the view, dialogs, drafts, the selected card) and wires the workspace to the components. Components receive data and callbacks, and do not call `fetch`.
- `pages/` holds one component per navigation view: HomePage, BoardPage, ListPage, CalendarPage, CanvasPage.
- `components/` is grouped by area: `ui/`, `panels/`, `home/`, `calendar/`, `canvas/`.
- `lib/` is plain TypeScript with no Svelte, grouped by domain. Its pure functions are the main unit-test surface.
- `styles/` holds the global stylesheets: `tokens.css` (every colour, type, spacing and shape value), `base.css` (element defaults and shared controls), `drawer.css`, and `pages/` for the home and calendar pages. Component styles are scoped in their own files.

## Security boundary

- Every request must name the local machine in its Host header (`127.0.0.1` or `localhost`).
- Browser writes must come from the board's own origin. The Vite dev origin is accepted only with the dev API host.
- Agent routes need a bearer credential: a workspace key from Settings (stored as a hash, compared by lookup), or the per-project `TASKAZI_AGENT_<PROJECT_ID>_TOKEN` (compared in constant time). The credential is checked before the request body is read.
- Request bodies are limited to 3 MB, except `/api/import` (100 MB).
- Stored text that is rendered later is sanitised: rich text by an allowlist in `rich-text.ts`, and links and images must use https. Local file paths and secret-looking strings are replaced in activity, blockers and evidence.
- Backup import reads the uploaded file only through a temporary copy, and refuses anything that is not a Taskazi database.

## Modules in the domain package

| Module            | Holds                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| `board-store.ts`  | `BoardStore`: the in-memory board, the save that writes only what changed, the version check, and the activity log. |
| `board-tasks.ts`  | `TaskBoard`: the card rules, and `CREATE_FIELDS` / `EDIT_FIELDS`.                                                   |
| `board-agents.ts` | `AgentBoard`: the rules for an agent working a card, and its keys and change feed.                                  |
| `board.ts`        | `Board`: projects, the whiteboard, backups, and the guarded methods (`GUARDED_METHODS`).                            |
| `persistence.ts`  | Reading the board from its tables, and writing only the tasks a change touched.                                     |
| `schema.ts`       | Opening the database in WAL mode, creating and upgrading tables, and the one-time removal of unused columns.        |
| `canvas.ts`       | Whiteboard items, their validation, and the whiteboard's history text.                                              |
| `agent-keys.ts`   | Creating, listing and revoking workspace keys; stored as hashes.                                                    |
| `agent-feed.ts`   | The change feed: what an agent has not yet been told.                                                               |
| `actors.ts`       | Who made a change, as a name: `agent:<key name>`, `human`, `agent`.                                                 |
| `descriptions.ts` | The checks on a card's notes: links, images and markup.                                                             |
| `backup.ts`       | Export and import of a whole board.                                                                                 |

Each module that changes state does so through `Board`, or through a function that receives the database and is called from `Board`. A new module needs a line here.

## Guarded methods

Every method that changes the board is listed in `GUARDED_METHODS` in `board.ts`. The guard reloads the board from the database after any failed change, and retries once when another process saved first. A failed change therefore never leaves part of itself in memory. The version in memory moves only after the commit succeeds.

## Security headers and limits

Every response carries a content security policy, `nosniff` and `no-referrer`. Agent requests are limited to 600 a minute per key, counted after the credential is checked.

## Checks

Lint (ESLint), types (`tsc` and svelte-check), the unit and integration test suite, coverage thresholds, and an end-to-end suite that runs the built app in Chromium (`npm run e2e`). Continuous integration runs verification and coverage on Node 22 and 24, the end-to-end suite on Node 24, and builds and starts the container.
