# Operating a Taskazi copy

The canonical operational runbook is [`docs/OPERATIONS.md`](../docs/OPERATIONS.md). This page gives agents and operators the rules they need to run Taskazi safely.

## Start

For the supported Docker path:

```sh
docker compose up --build
```

Open `http://127.0.0.1:4179`. For development from a clone, use Node.js 22.13 or later and `npm ci && npm run dev`; the web app runs on `127.0.0.1:5173` and the API on `127.0.0.1:4179`.

## Data and backups

The board is one SQLite file. Docker stores it in the `taskazi-data` volume; a clone defaults to `data/taskazi.sqlite`; `TASKAZI_DB` can choose another path. While the server is running, SQLite may also have WAL and shared-memory files.

Prefer Settings → Backup → Export for a portable backup. Stop the service before copying a live SQLite volume. Import creates copied projects and does not overwrite the existing board. Back up before upgrades. Downgrades are not supported after a newer schema has opened the database.

## Configuration boundary

The supported variables are documented in the root [`README.md`](../README.md#configuration): database path, port, host, web directory, MCP URL and credentials, and the AGPL source URL. Keep credentials outside the repository and process output. `TASKAZI_SOURCE_URL` is for modified network-served copies and is not an authentication setting.

## Health and recovery

```sh
curl http://127.0.0.1:4179/api/version
docker compose ps
docker compose logs -f taskazi
```

If an agent cannot connect, check the service, endpoint, loopback/container networking, and whether its key was revoked or the board volume was replaced. See the full troubleshooting sequence in [`docs/OPERATIONS.md`](../docs/OPERATIONS.md).
