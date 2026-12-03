export const NETWORK_MESSAGE = "Taskazi could not reach the API. Nothing was changed. Check that it is running, then try again.";
export const API_UNAVAILABLE_MESSAGE =
  "The Taskazi API is unavailable. Workspace data was not retained as current; retry while the API is running.";

export async function sendRequest(url: string, init?: RequestInit): Promise<Response | null> {
  try {
    return await fetch(url, init);
  } catch {
    return null;
  }
}

export async function requireResponse(url: string, init?: RequestInit): Promise<Response> {
  const response = await sendRequest(url, init);
  if (!response) throw new TypeError(NETWORK_MESSAGE);
  return response;
}

export async function readError(response: Response): Promise<string> {
  const body = await response.json().catch(() => null);
  return typeof body?.error === "string" ? body.error : `The server answered ${response.status}. Nothing was changed.`;
}

export async function readJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw new Error(await readError(response));
  return (await response.json()) as T;
}
