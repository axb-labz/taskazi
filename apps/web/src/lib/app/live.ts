import { sendRequest } from "../api/client";

const LIVE_REFRESH_MS = 2000;

export async function readVersion(): Promise<number | null> {
  try {
    const response = await sendRequest("/api/version");
    if (!response?.ok) return null;
    const body = (await response.json()) as { version?: unknown };
    return typeof body.version === "number" ? body.version : null;
  } catch {
    return null;
  }
}

export function createLiveRefresh(deps: { isBusy: () => boolean; reload: () => Promise<void> }) {
  let known: number | null = null;

  async function check() {
    if (document.hidden) return;
    const version = await readVersion();
    if (version === null || version === known) return;
    if (deps.isBusy()) return;
    await deps.reload();
  }

  return {
    readVersion,

    known: () => known,

    remember(version: number | null) {
      known = version;
    },

    start(): () => void {
      const timer = setInterval(check, LIVE_REFRESH_MS);
      return () => clearInterval(timer);
    },
    check,
  };
}
