<h1 align="center">
  <img src="apps/web/public/brand/taskazi-wordmark.svg" alt="Taskazi" width="360" />
</h1>

A local-first board for humans and or coding agents. People and agents can work on one board, under one set of rules.

Taskazi is ready to use locally. Start the board with Docker, or run it from a clone with Node.js.

<p align="center">
  <a href="https://taskazi.abubunamay.com">Open Taskazi</a> ·
  <a href="https://taskazi.abubunamay.com/docs.html">Read the documentation</a>
</p>

<p align="center">
  <img src="apps/web/public/brand/web-light.png" alt="Taskazi board showing the home dashboard" width="100%" />
</p>

## Quickstart

The quickest way is Docker (below). No AI, remote account, or model key is required, and the board is ready to use with no setup step.

## Run it with Docker

Requirements: Docker with Compose.

```sh
docker compose up --build
```

Open **http://127.0.0.1:4179**. The board is kept in a Docker volume, so it survives restarts. The port is published on this machine's loopback address only. Stop with `docker compose down`; add `-v` to delete the board as well.

## Connect an agent

Taskazi does not start agents. You connect one that is already installed, such as Claude Code or Codex.

1. Open **Settings → Agents** and give the agent a name, such as `Claude Code`.
2. Copy the setup for your client. The key is shown once. Revoke it at any time from the same place.
3. Copy the prompt or the project brief from the same panel into the project's `CLAUDE.md` or `AGENTS.md`, so the agent keeps the board up to date without being asked.

Then ask the agent for work, for example "add a card to the Pilot project for the login page, then start it". The card appears on your board as the agent works, and its history names the agent that made each change.

Agents and people share one board, with the same cards and columns. An agent can create, start, report on, block, clear blocks, finish, discard, send back and reorder cards, and delete them when your agent client gets your permission. It sees your changes at its next step. Its changes appear in each card's history and on the whiteboard's history.

## Configuration

| Variable                           | Default                 | Purpose                                                                                                                               |
| ---------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `TASKAZI_DB`                       | `data/taskazi.sqlite`   | SQLite file the API stores the board in. Unset, the board is `data/taskazi.sqlite` inside the project folder, created on first start. |
| `PORT`                             | `4179`                  | Port for the API.                                                                                                                     |
| `HOST`                             | `127.0.0.1`             | Address the API listens on. Docker sets `0.0.0.0` inside the container and publishes the port to loopback.                            |
| `TASKAZI_WEB_DIR`                  | none                    | Built web app to serve from the API. Docker sets it; in development Vite serves the app instead.                                      |
| `TASKAZI_URL`                      | `http://127.0.0.1:4179` | Where the stdio MCP adapter finds the API.                                                                                            |
| `TASKAZI_AGENT_TOKEN`              | none                    | Stdio adapter: a workspace key from Settings → Agents.                                                                                |
| `TASKAZI_AGENT_PROJECT`            | none                    | Stdio adapter: the project it acts on by default.                                                                                     |
| `TASKAZI_AGENT_<PROJECT_ID>_TOKEN` | none                    | An older, per-project agent credential. Still accepted; new setups use Settings → Agents.                                             |
| `TASKAZI_SOURCE_URL`               | none                    | Where the source of this copy is published. Shown as a link in Settings → About. Set it if you run a modified copy (AGPL-3.0 §13).    |

`npm start` runs the API only. To use the board in a browser from a clone, run `npm run dev`, which starts the API and the web app together.

**Limits.** Agents may make 600 requests a minute per key. A person's pages are not limited. The board has no sign-in: anyone who can reach its port can use it, so keep it on loopback (see [docs/OPERATIONS.md](docs/OPERATIONS.md)).

## Running from a clone

Requirements: Node.js 22.13 or later (24 is what CI and the container use; `.nvmrc` names it) and npm.

From this directory, install and start. The board is kept in `data/taskazi.sqlite` inside this folder, created on the first start. To keep it elsewhere, set `TASKAZI_DB` to a file path before starting.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173**. The API listens on 127.0.0.1:4179. Stop with Ctrl-C; data survives restart. For checks run `npm test` and `npm run build`.

To start with sample data instead of an empty board, run `npm run seed:demo`. It fills the board file with two demonstration projects, and copies an existing file to a backup first.

<details>
<summary>For contributors and agents extending Taskazi</summary>

## Project layout

```
agents/          guidance for agents and operators
docs/            technical references: domain rules, API, architecture, and operations
packages/domain/src/   the board: task rules, persistence, agent keys, the change feed, canvas, backups
apps/server/src/       the HTTP API, agent tools, request limits, the stdio adapter
apps/web/src/          the Svelte app: pages, components, plain TypeScript in lib/
```

Tests for web code sit next to the code they cover. Tests for the Node packages live in their `test` folders.

## Scripts

| Command                           | What it does                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------- |
| `npm run dev`                     | API and web app together, for local use                                             |
| `npm start`                       | API only                                                                            |
| `npm run seed:demo`               | Fills the board file with the demonstration board (backs up an existing file first) |
| `npm run mcp`                     | Agent adapter over stdio                                                            |
| `npm test`                        | Every test, once                                                                    |
| `npm run check`                   | Type checks for the web app                                                         |
| `npm run build`                   | Type-checks the whole workspace and builds the web app                              |
| `npm run format` / `format:check` | Format, or check formatting, with Prettier                                          |
| `npm run lint`                    | ESLint over the whole repository                                                    |
| `npm run test:coverage`           | Tests with coverage over every source file, and its floors                          |
| `npm run notices`                 | Regenerates THIRD-PARTY-NOTICES.md from the installed packages                      |
| `npm run verify`                  | Everything a change should pass: format, lint, Svelte checks, tests, build          |
| `docker compose up --build`       | The board in a container, on http://127.0.0.1:4179                                  |

</details>

## Backups

Settings → Backup exports the whole database as one file. Import adds a backup's projects to the board as copies, named "(imported)", and changes nothing already there. Tasks keep their content, notes, checklist and history. A copied card keeps its status and its history. Anything in a backup that fails today's checks is left out, and the import reports it.

## Keyboard shortcuts

- Board: `Shift` + `←` / `→` moves the selected card to the next column.
- Canvas: arrows nudge the selection, `Shift` + arrows nudge it by 10, `Ctrl` (or `Cmd`) + `Shift` + arrows resize it.
- Calendar: arrows move a bar by a day, `Shift` + arrows move its start, `Ctrl` (or `Cmd`) + `Shift` + arrows move its end.

Alt with arrows is never taken, so the browser keeps its back and forward shortcuts.

## How the board is stored

The board lives in one SQLite file. Every write runs in a transaction, and each saved change bumps a version number stored with the board. Two processes can share the file: when one of them saves, the other notices the new version, reloads, and retries its change against fresh data. A save writes only the rows that changed, so the cost of a change does not grow with the size of the whole board. Schema changes are additive and run in a transaction on start-up, so an older database opens without any manual step.

## Security boundary

See [SECURITY.md](SECURITY.md) for how to report a problem, and what is in and out of scope.

The server binds to loopback by default, and browser writes must come from the board's own origin. Agent keys and per-project tokens are bearer secrets; do not expose them in logs, prompts, activity, or source control. A key is shown once and stored only as a hash. Card content sent to an external assistant may be received by that assistant’s provider. Local storage does not prevent that. Taskazi does not sandbox connected assistants or limit separate operating-system access, and it never runs shell commands or launches agent sessions. Agents work on the board with the same permissions as a person. Permission to delete comes from your agent client, which asks you first; Taskazi does not add a rule of its own.

## Project information

For the platform guide and contribution instructions, see [agents/](agents/README.md), [docs/](docs/README.md), and [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Taskazi is free software under the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0-only).

If you run a modified copy of Taskazi for other people over a network, the AGPL asks you to offer those users the source of your modified version. Set `TASKAZI_SOURCE_URL` to where that source is, and it appears in Settings → About. The licence text is the authority on the exact terms.

The third-party packages and their licences are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Community

- [CONTRIBUTING.md](CONTRIBUTING.md): how to set up, check and submit a change. Commits are signed off with the Developer Certificate of Origin.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md): the standard that everyone taking part follows.
- [SECURITY.md](SECURITY.md): how to report a vulnerability in private.
- [CHANGELOG.md](CHANGELOG.md): what changed in each version.
