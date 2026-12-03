import { get, writable } from "svelte/store";
import { API_UNAVAILABLE_MESSAGE, NETWORK_MESSAGE, readError, readJson, requireResponse, sendRequest } from "../api/client";
import type { WhiteboardItem } from "../canvas/whiteboard";
import type { Project, Task } from "../types";
import { createLiveRefresh } from "./live";
import { scopeOf, type LoadScope } from "./load-scope";

const VERSION_HEADER = "x-taskazi-version";

export type ApiState = "unknown" | "available" | "unavailable";

export function createWorkspace(options: {
  isBusy: () => boolean;

  onChange?: () => void;
}) {
  const projects = writable<Project[]>([]);
  const project = writable("");
  const tasks = writable<Task[]>([]);
  const canvasItems = writable<WhiteboardItem[]>([]);
  const apiState = writable<ApiState>("unknown");
  const error = writable("");

  const live = createLiveRefresh({ isBusy: options.isBusy, reload: () => load() });

  async function send(url: string, init?: RequestInit): Promise<Response | null> {
    const response = await sendRequest(url, init);
    if (!response) error.set(NETWORK_MESSAGE);
    return response;
  }

  let loadSeq = 0;

  async function load(scope: LoadScope = "all"): Promise<void> {
    const seq = ++loadSeq;
    const versionBeforeLoad = await live.readVersion();
    try {
      const projectList = scope === "all" ? await readJson<Project[]>(await requireResponse("/api/projects")) : get(projects);
      if (seq !== loadSeq) return;
      projects.set(projectList);
      if (!get(project) && projectList[0]) project.set(projectList[0].id);
      const current = get(project);
      if (!current) {
        apiState.set("available");
        return;
      }
      const [loadedTasks, loadedCanvas] = await Promise.all([
        scope === "canvas" ? get(tasks) : readJson<Task[]>(await requireResponse(`/api/projects/${current}/tasks`)),
        scope === "tasks" ? get(canvasItems) : readJson<WhiteboardItem[]>(await requireResponse(`/api/projects/${current}/canvas`)),
      ]);
      if (seq !== loadSeq || current !== get(project)) return;
      tasks.set(loadedTasks);
      canvasItems.set(loadedCanvas);
      live.remember(versionBeforeLoad);
      apiState.set("available");
      error.set("");
      options.onChange?.();
    } catch (e: unknown) {
      if (seq !== loadSeq) return;
      apiState.set("unavailable");
      tasks.set([]);
      canvasItems.set([]);
      error.set(e instanceof TypeError ? API_UNAVAILABLE_MESSAGE : e instanceof Error && e.message ? e.message : API_UNAVAILABLE_MESSAGE);
    }
  }

  function changesOnlyOneCard(method: string, url: string): boolean {
    return method !== "DELETE" && /^\/api\/projects\/[^/]+\/tasks\/[^/]+(\/(notes|blocker|unblock|done|release|revise))?$/.test(url);
  }

  function isNextAfterKnown(response: Response): boolean {
    const known = live.known();
    return known !== null && Number(response.headers.get(VERSION_HEADER)) === known + 1;
  }

  async function write(url: string, method: string, body: unknown = {}): Promise<boolean> {
    const response = await send(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!response) return false;
    if (!response.ok) {
      error.set(await readError(response));
      return false;
    }
    if (changesOnlyOneCard(method, url) && isNextAfterKnown(response)) {
      const card = (await response.json()) as Task;
      const known = get(tasks).some((item) => item.id === card.id);
      if (known && card.projectId === get(project)) {
        tasks.update((list) => list.map((item) => (item.id === card.id ? card : item)));
        live.remember(Number(response.headers.get(VERSION_HEADER)));
        error.set("");
        options.onChange?.();
        return true;
      }
    }
    await load(scopeOf(method, url));
    return true;
  }

  return {
    projects,
    project,
    tasks,
    canvasItems,
    apiState,
    error,
    send,
    load,
    write,

    start: () => live.start(),
  };
}
