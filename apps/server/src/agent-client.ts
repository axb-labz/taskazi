export type SendRequest = (url: string, init: RequestInit) => Promise<Response>;

export function agentClient(options: { base: string; credential: string; fetch?: SendRequest }) {
  const send: SendRequest = options.fetch ?? ((url, init) => fetch(url, init));
  return async function call(method: string, path: string, body?: unknown): Promise<unknown> {
    let response: Response;
    try {
      response = await send(`${options.base}${path}`, {
        method,
        headers: { authorization: `Bearer ${options.credential}`, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      throw Error(unreachableMessage(options.base, error));
    }
    const text = await response.text();
    if (!response.ok) throw Error(refusalMessage(response.status, extractError(text), options.base));
    return text ? JSON.parse(text) : { ok: true };
  };
}

function extractError(text: string): string | undefined {
  try {
    const parsed = JSON.parse(text) as { error?: unknown };
    return typeof parsed.error === "string" ? parsed.error : undefined;
  } catch {
    return undefined;
  }
}

function unreachableMessage(base: string, error: unknown): string {
  const cause = error instanceof Error ? (error.cause as { code?: string; message?: string } | undefined) : undefined;
  const detail = cause?.code ?? cause?.message ?? (error instanceof Error ? error.message : "unknown error");
  return [
    `Taskazi is not reachable at ${base} (${detail}).`,
    "Check that the board is running: for Docker, run `docker compose ps` in the project folder, then `docker compose up -d` if it is stopped.",
    "Check that TASKAZI_URL is the board's address, for example http://127.0.0.1:4179.",
  ].join(" ");
}

function refusalMessage(status: number, reason: string | undefined, base: string): string {
  const said = reason ?? `Taskazi API ${status}`;
  if (status === 401) return `${said}. The agent key was refused. Check TASKAZI_AGENT_TOKEN, or create a new key in Settings → Agents.`;
  if (status === 403)
    return `${said}. Taskazi only accepts requests addressed to 127.0.0.1 or localhost, so set TASKAZI_URL to http://127.0.0.1:4179 (the address used was ${base}).`;
  return said;
}
