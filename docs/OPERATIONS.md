# Operating Taskazi

Taskazi is one person's board, run on the machine it is opened from. This document covers keeping it running, keeping it safe, and moving it to a new version. For what the settings and agent features do, see the [README](../README.md).

## Where the board lives

With Docker, the board is one SQLite file, `taskazi.sqlite`, in the volume `taskazi-data`, which Compose mounts at `/data` in the container. While the board runs, SQLite also keeps `taskazi.sqlite-wal` and `taskazi.sqlite-shm` next to it. They hold recent changes that have not yet been merged into the main file. Do not copy the main file alone while the board is running: copy it with **Settings → Backup → Export**, or stop the container first.

Without Docker, the file is `data/taskazi.sqlite` in the project folder, unless `TASKAZI_DB` names another file.

## Back up

**The simplest backup** is the one the app makes: **Settings → Backup → Export backup**. It writes one file that holds the whole board, with each agent's working credentials removed. Keep it somewhere safe.

**A full copy of the volume**, taken while the board is stopped, keeps everything, including the agent keys (stored as hashes):

```sh
docker compose down
docker run --rm -v taskazi-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/taskazi-data-$(date +%Y%m%d).tgz -C /data .
docker compose up -d
```

## Restore

**Importing a backup** (Settings → Backup → Import) adds its projects to the board as copies, named "(imported)". It never replaces what is there. A copied task keeps its saved status, including In progress; agent keys are not imported and must be created again if needed.

**Replacing the whole board** is a manual step, because the app does not offer it yet. Stop the board first, so nothing writes while the files change:

```sh
docker compose down
docker run --rm -v taskazi-data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -rf /data/* /data/.[!.]* 2>/dev/null; tar xzf /backup/taskazi-data-YYYYMMDD.tgz -C /data'
docker compose up -d
```

Check the board after the restore. Keep the backup you replaced until you are sure the restored one is right.

## Upgrade

```sh
git pull
docker compose up -d --build
```

The board upgrades itself when it starts. Schema changes are additive, and a one-time cleanup for unreleased databases runs on the first start. Back up before an upgrade anyway.

**Downgrading is not supported.** Once a newer version has opened a board, an older one may not understand the extra columns it has added. To go back, restore the backup you took before the upgrade.

## Running it

| Check                           | How                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Is it up?                       | `curl http://127.0.0.1:4179/api/version` returns a version number. Docker also reports the health check in `docker compose ps`. |
| What is it doing?               | `docker compose logs -f taskazi`                                                                                                |
| What version and licence is it? | `curl http://127.0.0.1:4179/api/about`, or Settings → About.                                                                    |
| Which agents are connected?     | Settings → Agents. Revoke a key there to disconnect that agent at once.                                                         |

Agents are limited to 600 requests a minute per key. A key that goes over the limit gets an HTTP 429 response with a `Retry-After` header until the minute passes. People's pages are not limited.

## When an agent loses its connection

The agent's own error names what went wrong. Check these in order:

1. **The board is stopped.** `docker compose ps` shows `exited`. Start it with `docker compose up -d`. A container stopped by hand does not restart by itself, even with `restart: unless-stopped`.
2. **The address is wrong.** Use `http://127.0.0.1:4179/api/agent/mcp`, or `TASKAZI_URL=http://127.0.0.1:4179` for the stdio adapter. `localhost` also works, but on some machines it resolves to IPv6 first, and the Docker port is only on IPv4 loopback.
3. **The agent runs inside a container.** The board is reachable from another container only with host networking (`--network host` on Linux). Its loopback port is not reachable through `host.docker.internal`, and a container-name address is refused with "Only local requests are accepted". Running the agent on the host avoids this.
4. **The key was revoked or the board was reset.** A key on a fresh volume does not exist. The error says "Invalid project agent credential"; create a new key in Settings → Agents.

## Network and access

The container publishes port 4179 only on `127.0.0.1`, so other machines on the network cannot reach it. Do not change that to `0.0.0.0` or put the board on the open internet. Taskazi has no sign-in by design: anyone who can reach the port can use the board, and a process on the same machine can do the same. Keep the board on a machine you trust.

## Running a modified copy

Taskazi is licensed under the AGPL-3.0. If you run a modified copy and let other people use it over a network, the licence asks you to offer them the source of your modified version. Give the address of that source in the `TASKAZI_SOURCE_URL` environment variable, for example `TASKAZI_SOURCE_URL=https://example.org/your-taskazi docker compose up -d`. It then appears as a link in Settings → About.

## Environment variables

The full list is in the [README](../README.md#configuration). The ones an operator usually sets are `TASKAZI_SOURCE_URL` (above), `PORT` (the port inside the container), and `TASKAZI_DB` (outside Docker only).
