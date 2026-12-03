# Changelog

All notable changes are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project follows [Semantic Versioning](https://semver.org/) once it reaches 1.0.

## 0.1.0

First release.

### Added

- A local board for one person and the agents they connect, with Home, Board, List, Calendar and Canvas views.
- Projects with a description, cards with a brief, checklist, labels, priority, colour, start and due dates, and a history that names who made each change.
- Comments on a card: people leave them from the task detail, and agents leave them with `add_note`. Comments are kept in the card's history.
- A task detail that shows only the sections a card has content for. Edit mode shows every field.
- A whiteboard with notes, shapes, images and task cards, Undo and Redo, and its own history showing who changed each item.
- Agents over MCP (Streamable HTTP at `/api/agent/mcp`, or stdio). Agents use the same cards and columns as people: they create, start, report progress, block and clear blocks, submit for review, finish, send back, reorder, delete, and add whiteboard notes.
- Agent keys created and revoked in Settings, stored as hashes, with setup text for Claude Code, Codex and other MCP clients, and a project brief to paste into a repository.
- A change feed: each agent is told what people and other agents changed since it last looked.
- Backups: export the whole database, and import a backup as copies of its projects.
- A seeded demonstration board (`npm run seed:demo`) with two projects, for trying the app.
- Docker: a two-stage image on Alpine (about 211 MB), with a compose file that publishes the board on loopback only.
- An About section with the version, the licence, and a source link that the operator can set.

### Security

- Agent requests are limited to 600 a minute per key. Responses carry a content security policy, `nosniff` and `no-referrer`.
- Agent credentials are stored as hashes, and an agent key is shown once, when it is created.
- Writes from the browser must come from the board's own origin. The server listens on loopback unless it is told otherwise.
