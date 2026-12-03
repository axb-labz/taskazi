// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App.svelte";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, "showSaveFilePicker");
  window.localStorage.clear();
});

const project = { id: "p1", name: "Launch", description: "" };
const task = {
  id: "t1",
  projectId: "p1",
  title: "Write the launch note",
  brief: "",
  status: "ready",
  priority: "normal",
  color: "slate",
  labels: [],
  checklist: [],
  events: [],
  attempts: [],
  position: 0,
};

function appPointer(target: Element, type: "dragstart" | "dragover" | "drop" | "dragend", transfer: DataTransfer) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 });
  Object.defineProperty(event, "dataTransfer", { value: transfer });
  target.dispatchEvent(event);
}

function appCanvasPointer(target: Element, type: "pointerdown" | "pointerup", x: number, y: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperties(event, { pointerId: { value: 1 }, pointerType: { value: "mouse" }, isPrimary: { value: true } });
  target.dispatchEvent(event);
}

function appDateAt(offset: number) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function waitForWorkspaceLoad() {
  await waitFor(() => {
    const calls = (fetch as unknown as { mock?: { calls: unknown[][] } }).mock?.calls ?? [];
    expect(calls.some(([url]) => url === "/api/projects/p1/tasks")).toBe(true);
  });
}

function fakeApi(writeStatus = 200) {
  const writes: { method: string; url: string; body: unknown }[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    if (method !== "GET") {
      writes.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      return writeStatus === 200 ? json({ ok: true }) : json({ error: "The server refused that change." }, writeStatus);
    }
    if (url === "/api/projects") return json([project]);
    if (url === "/api/projects/p1/tasks") return json([task]);
    if (url === "/api/projects/p1/canvas") return json([]);
    return json({ error: "Not found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, writes };
}

describe("App", () => {
  it("tells the user when the API cannot be reached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const { findAllByRole } = render(App);

    const alerts = await findAllByRole("alert");
    expect(alerts.some((alert) => alert.textContent?.includes("The Taskazi API is unavailable"))).toBe(true);
  });

  it("loads the workspace, opens a task from the list, and sends an edit to the API", async () => {
    const { writes } = fakeApi();
    const { getAllByRole, findByRole, getByLabelText, findAllByRole } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "List view" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "List view" })[0]);
    await fireEvent.click((await findAllByRole("button", { name: /Write the launch note/ }))[0]);

    const drawer = await findByRole("dialog", { name: "Task details" });
    expect(drawer.textContent).toContain("Write the launch note");

    await fireEvent.click(getAllByRole("button", { name: "Edit task" })[0]);
    const priority = getByLabelText("Task priority") as HTMLSelectElement;
    await fireEvent.change(priority, { target: { value: "high" } });
    await waitFor(() => expect(writes).toContainEqual({ method: "PATCH", url: "/api/projects/p1/tasks/t1", body: { priority: "high" } }));
  });

  it("reloads only the card list after a card is edited, not the projects or the whiteboard", async () => {
    const { fetchMock } = fakeApi();
    const { getAllByRole, findAllByRole, getByLabelText, findByRole } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "List view" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "List view" })[0]);
    await fireEvent.click((await findAllByRole("button", { name: /Write the launch note/ }))[0]);
    await findByRole("dialog", { name: "Task details" });
    await fireEvent.click(getAllByRole("button", { name: "Edit task" })[0]);
    fetchMock.mockClear();
    await fireEvent.change(getByLabelText("Task priority") as HTMLSelectElement, { target: { value: "high" } });
    await waitFor(() => expect(fetchMock.mock.calls.map(([url]) => url)).toContain("/api/projects/p1/tasks"));

    const reads = fetchMock.mock.calls
      .filter(([, init]) => !init?.method || init.method === "GET")
      .map(([url]) => url)
      .filter((url) => url !== "/api/version");
    expect(reads).toEqual(["/api/projects/p1/tasks"]);
  });

  it("shows the server's reason when a write is refused", async () => {
    fakeApi(409);
    const { getAllByRole, findByRole, getByLabelText, findAllByRole } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "List view" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "List view" })[0]);
    await fireEvent.click((await findAllByRole("button", { name: /Write the launch note/ }))[0]);
    await fireEvent.click(getAllByRole("button", { name: "Edit task" })[0]);
    await fireEvent.change(getByLabelText("Task priority") as HTMLSelectElement, { target: { value: "urgent" } });
    const alert = await findByRole("alert");
    expect(alert.textContent).toContain("The server refused that change.");
  });

  it("imports a backup from Settings as new projects and shows what was added", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/import") return json({ projects: 1, tasks: 4, canvasItems: 2, skipped: [] });
      if (init?.method && init.method !== "GET") return json({ ok: true });
      if (url === "/api/projects") return json([project]);
      if (url === "/api/projects/p1/tasks") return json([task]);
      if (url === "/api/projects/p1/canvas") return json([]);
      return json({ error: "Not found" }, 404);
    });
    vi.stubGlobal("fetch", fetchMock);
    const { getAllByRole, findByText, getByLabelText } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "Open settings" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "Open settings" })[0]);
    const file = new File(["sqlite"], "backup.sqlite", { type: "application/vnd.sqlite3" });
    await fireEvent.change(getByLabelText("Backup file to import"), { target: { files: [file] } });
    expect(await findByText("Imported 1 project, 4 tasks and 2 whiteboard items.")).toBeTruthy();
    const posted = fetchMock.mock.calls.find(([url]) => url === "/api/import");
    expect(posted?.[1]?.method).toBe("POST");
  });
});

describe("App error handling and project switching", () => {
  const second = { id: "p2", name: "Pilot", description: "" };
  const pilotTask = { ...task, id: "t2", projectId: "p2", title: "Pilot launch checklist" };

  it("shows the server's message when the project list cannot be read, instead of failing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ error: "The database is busy. Try again." }, 500)),
    );
    const { findAllByRole } = render(App);
    const alerts = await findAllByRole("alert");
    expect(alerts.some((alert) => alert.textContent?.includes("The database is busy. Try again."))).toBe(true);
  });

  it("ignores a slow answer for the previous project, so the shown project's tasks stay correct", async () => {
    let releaseFirst: (response: Response) => void = () => {};
    const firstTasks = new Promise<Response>((resolve) => (releaseFirst = resolve));
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/projects") return json([project, second]);
        if (url === "/api/projects/p1/tasks" && calls++ === 0) return firstTasks;
        if (url === "/api/projects/p1/tasks") return json([task]);
        if (url === "/api/projects/p2/tasks") return json([pilotTask]);
        if (url.endsWith("/canvas")) return json([]);
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getAllByRole, findByRole, queryByText, getByText } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "Projects" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "Projects" })[0]);
    await fireEvent.click(await findByRole("button", { name: "Open" }));
    await waitFor(() => expect(getByText("Pilot launch checklist")).toBeTruthy());
    releaseFirst(json([task]));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(queryByText("Write the launch note")).toBeNull();
    expect(getByText("Pilot launch checklist")).toBeTruthy();
  });

  it("keeps the current project when deleting it fails", async () => {
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/projects" && !init?.method) return json([project, second]);
        if (url === "/api/projects/p1/tasks") return json([task]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/projects/p2" && init?.method === "DELETE") return json({ error: "Could not delete the project." }, 500);
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getAllByRole, findByRole, findAllByRole, getAllByText } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "Projects" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "Projects" })[0]);
    await fireEvent.click(await findByRole("button", { name: "Edit Pilot" }));
    await fireEvent.click(await findByRole("button", { name: "Delete project" }));
    const alerts = await findAllByRole("alert");
    expect(alerts.some((alert) => alert.textContent?.includes("Could not delete the project."))).toBe(true);

    expect(getAllByText("Launch").length).toBeGreaterThan(0);
  });

  it("reports a save that never reaches the server, instead of failing silently", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "PATCH") throw new TypeError("Failed to fetch");
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json([task]);
        if (url === "/api/projects/p1/canvas") return json([]);
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getAllByRole, findAllByRole, findByRole, getByLabelText } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "List view" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "List view" })[0]);
    await fireEvent.click((await findAllByRole("button", { name: /Write the launch note/ }))[0]);
    await fireEvent.click(getAllByRole("button", { name: "Edit task" })[0]);
    await fireEvent.change(getByLabelText("Task priority") as HTMLSelectElement, { target: { value: "urgent" } });
    const alert = await findByRole("alert");
    expect(alert.textContent).toContain("could not reach the API");
  });
});

describe("App: live refresh", () => {
  function liveApi() {
    const state = { version: 1, tasks: [task] as unknown[] };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if ((init?.method ?? "GET") !== "GET") return json({ ok: true });
        if (url === "/api/version") return json({ version: state.version });
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json(state.tasks);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/agent-keys") return json([]);
        return json({ error: "Not found" }, 404);
      }),
    );
    const agentCard = { ...task, id: "t2", title: "Card from an agent", position: 1 };
    return {
      agentChanged() {
        state.tasks = [task, agentCard];
        state.version += 1;
      },
    };
  }

  it("shows a card an agent added while the page is open", async () => {
    const api = liveApi();
    const { findAllByText, queryAllByText } = render(App);
    await findAllByText("Write the launch note");
    api.agentChanged();
    await waitFor(() => expect(queryAllByText("Card from an agent").length).toBeGreaterThan(0), { timeout: 5000 });
  });

  it("holds the refresh while Settings is open, and applies it once Settings closes", async () => {
    const api = liveApi();
    const { findAllByText, getByRole, queryAllByText } = render(App);
    await findAllByText("Write the launch note");
    await fireEvent.click(getByRole("button", { name: "Open settings" }));
    api.agentChanged();
    await new Promise((resolve) => setTimeout(resolve, 2600));
    expect(queryAllByText("Card from an agent")).toHaveLength(0);
    await fireEvent.click(getByRole("button", { name: "Close settings" }));
    await waitFor(() => expect(queryAllByText("Card from an agent").length).toBeGreaterThan(0), { timeout: 5000 });
  });
});

describe("App task and project creation", () => {
  it("creates a task from the create menu, refreshes the board and opens its details", async () => {
    const created = { ...task, id: "t2", title: "Prepare release", position: 1 };
    const tasks = [task];
    const writes: { method: string; url: string; body: unknown }[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      if (method !== "GET") {
        const body = init?.body ? JSON.parse(String(init.body)) : undefined;
        writes.push({ method, url, body });
        if (method === "POST" && url === "/api/projects/p1/tasks") {
          tasks.push(created);
          return json(created);
        }
        return json({ ok: true });
      }
      if (url === "/api/projects") return json([project]);
      if (url === "/api/projects/p1/tasks") return json(tasks);
      if (url === "/api/projects/p1/canvas") return json([]);
      if (url === "/api/version") return json({ version: 1 });
      if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
      if (url === "/api/agent-keys") return json([]);
      return json({ error: "Not found" }, 404);
    });
    vi.stubGlobal("fetch", fetchMock);
    const { getByRole, getByLabelText, findByRole } = render(App);
    await waitFor(() => expect(getByRole("button", { name: "Open create menu" })).toBeTruthy());
    await fireEvent.click(getByRole("button", { name: "Open create menu" }));
    await fireEvent.click(getByRole("button", { name: "Create task" }));
    const dialog = getByRole("dialog", { name: "Add a task" });
    await fireEvent.input(getByRole("textbox", { name: /Task title/ }), { target: { value: "Prepare release" } });
    await fireEvent.input(getByLabelText("New task description"), { target: { value: "Finalize launch notes" } });
    await fireEvent.submit(dialog.querySelector("form")!);

    const details = await findByRole("dialog", { name: "Task details" });
    expect(details.textContent).toContain("Prepare release");
    expect(writes).toContainEqual({
      method: "POST",
      url: "/api/projects/p1/tasks",
      body: expect.objectContaining({ title: "Prepare release", brief: "Finalize launch notes" }),
    });
  });

  it("creates a project from the create menu and opens its board", async () => {
    const created = { id: "p2", name: "Pilot", description: "A small launch" };
    let projects = [project];
    const requests: string[] = [];
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      requests.push(`${method} ${url}`);
      if (method === "POST" && url === "/api/projects") {
        projects = [...projects, created];
        return json(created);
      }
      if (url === "/api/projects") return json(projects);
      if (url === "/api/projects/p1/tasks" || url === "/api/projects/p2/tasks") return json([]);
      if (url === "/api/projects/p1/canvas" || url === "/api/projects/p2/canvas") return json([]);
      if (url === "/api/version") return json({ version: 1 });
      if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
      return json({ error: "Not found" }, 404);
    });
    vi.stubGlobal("fetch", fetchMock);
    const { getByRole, getByLabelText, findByText } = render(App);
    await waitFor(() => expect(getByRole("button", { name: "Open create menu" })).toBeTruthy());
    await fireEvent.click(getByRole("button", { name: "Open create menu" }));
    await fireEvent.click(getByRole("button", { name: "Create project" }));
    const dialog = getByRole("dialog", { name: "Create a project" });
    await fireEvent.input(getByRole("textbox", { name: /Project name/ }), { target: { value: "Pilot" } });
    await fireEvent.input(getByLabelText("Description"), { target: { value: "A small launch" } });
    await fireEvent.submit(dialog.querySelector("form")!);

    await findByText("Pilot");
    await waitFor(() => expect(requests).toContain("GET /api/projects/p2/tasks"));
    expect(requests).toContain("GET /api/projects/p2/canvas");
  });
});

describe("App blocker workflow", () => {
  it("sets and clears a blocker from task edit mode", async () => {
    const mutableTask: typeof task & { blocker?: string } = { ...task };
    const writes: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        if (method !== "GET") {
          writes.push(`${method} ${url}`);
          if (url.endsWith("/blocker")) mutableTask.blocker = JSON.parse(String(init?.body)).reason;
          if (url.endsWith("/unblock")) mutableTask.blocker = "";
          return json({ ok: true });
        }
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json([mutableTask]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, getAllByRole, getByLabelText, findAllByRole, findAllByText } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "List view" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "List view" })[0]);
    await fireEvent.click((await findAllByRole("button", { name: /Write the launch note/ }))[0]);
    await fireEvent.click(getByRole("button", { name: "Edit task" }));
    await fireEvent.input(getByLabelText("Blocker reason"), { target: { value: "Waiting for review" } });
    await fireEvent.submit(getByLabelText("Blocker reason").closest("form")!);
    expect((await findAllByText("Waiting for review")).length).toBeGreaterThan(0);
    expect(writes).toContain("POST /api/projects/p1/tasks/t1/blocker");
    await fireEvent.click(getByRole("button", { name: "Clear blocker" }));
    await waitFor(() => expect(writes).toContain("POST /api/projects/p1/tasks/t1/unblock"));
  });
});

describe("App preferences and canvas history", () => {
  it("persists theme and start-page choices from Settings", async () => {
    fakeApi();
    const { getByRole } = render(App);
    await waitFor(() => expect(getByRole("button", { name: "Open settings" })).toBeTruthy());
    await fireEvent.click(getByRole("button", { name: "Open settings" }));
    await fireEvent.click(getByRole("radio", { name: "Dark" }));
    await fireEvent.click(getByRole("radio", { name: "Canvas" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("loads whiteboard history when the history panel is opened", async () => {
    const requests: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        requests.push(url);
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json([]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/projects/p1/canvas/history") {
          return json([
            { at: "2026-11-26T10:00:00.000Z", actor: "agent:Claude Code", kind: "created", text: 'Added a sticky note: "Plan"' },
          ]);
        }
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, getAllByRole, findByText } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "Canvas view" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "Canvas view" })[0]);
    await fireEvent.click(getByRole("button", { name: "History" }));
    expect(await findByText('Added a sticky note: "Plan"')).toBeTruthy();
    expect(requests).toContain("/api/projects/p1/canvas/history");
  });
});

describe("App project editing", () => {
  it("saves the project name and description together and closes edit mode", async () => {
    let currentProject = { ...project };
    const writes: { method: string; url: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        if (method !== "GET") {
          const body = init?.body ? JSON.parse(String(init.body)) : undefined;
          writes.push({ method, url, body });
          if (method === "PATCH" && url === "/api/projects/p1") currentProject = { ...currentProject, ...body };
          return json({ ok: true });
        }
        if (url === "/api/projects") return json([currentProject]);
        if (url === "/api/projects/p1/tasks") return json([task]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, getByLabelText, findByRole, queryByLabelText } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getByRole("button", { name: "Projects" }));
    await fireEvent.click(getByRole("button", { name: "Edit Launch" }));
    await fireEvent.input(getByLabelText("Name"), { target: { value: "Release" } });
    await fireEvent.input(getByLabelText("Description"), { target: { value: "Ship the first version" } });
    await fireEvent.click(getByRole("button", { name: "Save" }));
    expect(await findByRole("heading", { name: "Release" })).toBeTruthy();
    await waitFor(() => expect(queryByLabelText("Name")).toBeNull());
    expect(writes).toContainEqual({
      method: "PATCH",
      url: "/api/projects/p1",
      body: { name: "Release", description: "Ship the first version" },
    });
  });
});

describe("App dialog failures and Escape", () => {
  it("keeps failed create dialogs open, shows the server message, and closes each on Escape", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        if (method === "POST" && url === "/api/projects/p1/tasks") return json({ error: "Task could not be created." }, 422);
        if (method === "POST" && url === "/api/projects") return json({ error: "Project name is already used." }, 409);
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json([task]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, queryByLabelText, queryByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getByRole("button", { name: "Open create menu" }));
    await fireEvent.click(getByRole("button", { name: "Create task" }));
    const taskDialog = getByRole("dialog", { name: "Add a task" });
    await fireEvent.input(getByRole("textbox", { name: /Task title/ }), { target: { value: "Will fail" } });
    await fireEvent.submit(taskDialog.querySelector("form")!);
    await waitFor(() => expect(getByRole("alert").textContent).toContain("Task could not be created."));
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(queryByRole("dialog", { name: "Add a task" })).toBeNull();

    await fireEvent.click(getByRole("button", { name: "Open create menu" }));
    await fireEvent.click(getByRole("button", { name: "Create project" }));
    const projectDialog = getByRole("dialog", { name: "Create a project" });
    await fireEvent.input(getByRole("textbox", { name: /Project name/ }), { target: { value: "Launch" } });
    await fireEvent.submit(projectDialog.querySelector("form")!);
    await waitFor(() => expect(getByRole("alert").textContent).toContain("Project name is already used."));
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(queryByRole("dialog", { name: "Create a project" })).toBeNull();
    expect(queryByLabelText("Task title")).toBeNull();
  });
});

describe("App Escape handling", () => {
  it("closes the create menu, task drawer, canvas history and panels from the top layer down", async () => {
    fakeApi();
    const { getByRole, getAllByRole, findAllByRole, queryByRole } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "List view" }).length).toBeGreaterThan(0));

    await fireEvent.click(getByRole("button", { name: "Open create menu" }));
    expect(getByRole("button", { name: "Close create menu" }).getAttribute("aria-expanded")).toBe("true");
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(getByRole("button", { name: "Open create menu" }).getAttribute("aria-expanded")).toBe("false");

    await fireEvent.click(getAllByRole("button", { name: "List view" })[0]);
    await fireEvent.click((await findAllByRole("button", { name: /Write the launch note/ }))[0]);
    expect(await findAllByRole("dialog", { name: "Task details" })).toHaveLength(1);
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(queryByRole("dialog", { name: "Task details" })).toBeNull();

    await fireEvent.click(getAllByRole("button", { name: "Canvas view" })[0]);
    await fireEvent.click(getByRole("button", { name: "History" }));
    expect(await findAllByRole("region", { name: "Whiteboard history" })).toHaveLength(1);
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(queryByRole("region", { name: "Whiteboard history" })).toBeNull();

    await fireEvent.click(getByRole("button", { name: "Open settings" }));
    expect(queryByRole("dialog", { name: "Settings" })).not.toBeNull();
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(queryByRole("dialog", { name: "Settings" })).toBeNull();

    await fireEvent.click(getByRole("button", { name: "Projects" }));
    expect(queryByRole("dialog", { name: "Projects" })).not.toBeNull();
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(queryByRole("dialog", { name: "Projects" })).toBeNull();
  });
});

describe("App board workflows", () => {
  it("creates a card, moves it between columns and blocks it with a reason", async () => {
    const boardTask: typeof task & { blocker?: string } = { ...task };
    const boardTasks: (typeof task & { blocker?: string })[] = [boardTask];
    const writes: { method: string; url: string; body: Record<string, unknown> }[] = [];
    const transfer = { setData: vi.fn(), getData: vi.fn(() => "t1"), effectAllowed: "move", dropEffect: "" } as unknown as DataTransfer;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        if (method !== "GET") {
          const body = init?.body ? JSON.parse(String(init.body)) : {};
          writes.push({ method, url, body });
          if (method === "POST" && url === "/api/projects/p1/tasks") {
            const created = {
              ...task,
              id: "t2",
              title: String(body.title),
              status: String(body.status ?? "inbox"),
              position: boardTasks.length,
            };
            boardTasks.push(created);
            return json(created);
          }
          if (method === "PATCH" && url.endsWith("/tasks/t1")) Object.assign(boardTask, body);
          if (method === "POST" && url.endsWith("/tasks/t1/blocker")) boardTask.blocker = String(body.reason);
          return json({ ok: true });
        }
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json(boardTasks);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, getByLabelText, getAllByRole, findByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getAllByRole("button", { name: "Board view" })[0]);
    const todo = within(getByRole("group", { name: /To do/ }));
    await fireEvent.click(todo.getByRole("button", { name: "+ Add a task" }));
    const draft = getByRole("textbox", { name: "New task in To do" });
    await fireEvent.input(draft, { target: { value: "Inline task" } });
    await fireEvent.submit(draft.closest("form")!);
    await waitFor(() =>
      expect(writes).toContainEqual({
        method: "POST",
        url: "/api/projects/p1/tasks",
        body: { title: "Inline task", brief: "", status: "inbox" },
      }),
    );
    const card = await findByRole("article", { name: /Write the launch note/ });
    const inProgress = getByRole("group", { name: /In progress/ });
    appPointer(card, "dragstart", transfer);
    appPointer(inProgress, "dragover", transfer);
    appPointer(inProgress, "drop", transfer);
    await waitFor(() =>
      expect(writes).toContainEqual({ method: "PATCH", url: "/api/projects/p1/tasks/t1", body: { status: "in_progress" } }),
    );
    await waitFor(() => expect(boardTask.status).toBe("in_progress"));

    const movedCard = getByRole("article", { name: /Write the launch note/ });
    const blocked = getByRole("group", { name: /Blocked/ });
    appPointer(movedCard, "dragstart", transfer);
    appPointer(blocked, "dragover", transfer);
    appPointer(blocked, "drop", transfer);
    const dialog = await findByRole("dialog", { name: "Mark as blocked" });
    await fireEvent.input(getByLabelText("What is in the way?"), { target: { value: "Waiting for review" } });
    await fireEvent.submit(dialog.querySelector("form")!);
    await waitFor(() => expect(boardTask.blocker).toBe("Waiting for review"));
    expect(writes).toContainEqual({ method: "POST", url: "/api/projects/p1/tasks/t1/blocker", body: { reason: "Waiting for review" } });
  });
});

describe("App comments and deletion", () => {
  it("saves a comment and only deletes a task after confirmation", async () => {
    const mutableTask = { ...task, events: [] as { actor: string; kind: string; text: string; at: string }[] };
    const writes: string[] = [];
    vi.stubGlobal("confirm", vi.fn().mockReturnValueOnce(false).mockReturnValue(true));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        if (method !== "GET") {
          writes.push(`${method} ${url}`);
          if (method === "POST" && url.endsWith("/notes")) {
            const body = JSON.parse(String(init?.body));
            mutableTask.events.push({ actor: "human", kind: "note", text: body.text, at: new Date().toISOString() });
          }
          return json({ ok: true });
        }
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json(writes.includes("DELETE /api/projects/p1/tasks/t1") ? [] : [mutableTask]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, getByLabelText, getAllByRole, findAllByRole, queryByRole } = render(App);
    await waitFor(() => expect(getAllByRole("button", { name: "List view" }).length).toBeGreaterThan(0));
    await fireEvent.click(getAllByRole("button", { name: "List view" })[0]);
    await fireEvent.click((await findAllByRole("button", { name: /Write the launch note/ }))[0]);
    await fireEvent.input(getByLabelText("Comment"), { target: { value: "  Release reviewed  " } });
    await fireEvent.submit(getByLabelText("Comment").closest("form")!);
    expect(writes).toContain("POST /api/projects/p1/tasks/t1/notes");
    expect(mutableTask.events[0].text).toBe("Release reviewed");

    await fireEvent.click(getByRole("button", { name: "Edit task" }));
    await fireEvent.click(getByRole("button", { name: "Delete task" }));
    expect(writes).not.toContain("DELETE /api/projects/p1/tasks/t1");
    expect(queryByRole("dialog", { name: "Task details" })).not.toBeNull();
    await fireEvent.click(getByRole("button", { name: "Delete task" }));
    await waitFor(() => expect(queryByRole("dialog", { name: "Task details" })).toBeNull());
    expect(writes).toContain("DELETE /api/projects/p1/tasks/t1");
  });
});

describe("App calendar and canvas requests", () => {
  it("opens a new task with the selected calendar day as its due date", async () => {
    fakeApi();
    const { getAllByRole, getByLabelText, getByRole, queryByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getAllByRole("button", { name: "Calendar view" })[0]);
    const firstDay = getAllByRole("button", { name: /Add a task due/ })[0];
    await fireEvent.click(firstDay);
    const dialog = getByRole("dialog", { name: "Add a task" });
    expect((getByLabelText("New task due date") as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect((getByLabelText("New task start date") as HTMLInputElement).value).toBe("");
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(queryByRole("dialog", { name: "Add a task" })).toBeNull();
    expect(dialog.isConnected).toBe(false);
  });

  it("shows the server's refusal when a canvas batch cannot be saved", async () => {
    const { writes } = fakeApi(409);
    const { getAllByRole, container, findByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getAllByRole("button", { name: "Canvas view" })[0]);
    await fireEvent.click(container.querySelector('button[aria-label="Sticky note"]') as HTMLElement);
    const stage = container.querySelector(".wb-stage") as HTMLElement;
    appCanvasPointer(stage, "pointerdown", 300, 200);
    appCanvasPointer(stage, "pointerup", 300, 200);
    expect(await findByRole("alert")).toBeTruthy();
    expect(writes.some((write) => write.method === "POST" && write.url === "/api/projects/p1/canvas/items")).toBe(true);
  });
});

describe("App connected-agent settings", () => {
  it("creates a key, dismisses its one-time setup, revokes it and removes the revoked key", async () => {
    const key = { id: "k1", name: "Worker", createdAt: new Date().toISOString(), revokedAt: null as string | null };
    let present = false;
    const writes: string[] = [];
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        if (method === "POST" && url === "/api/agent-keys") {
          present = true;
          return json({ ...key, token: "test-only-token" });
        }
        if (method === "DELETE") {
          writes.push(`${method} ${url}`);
          if (url.endsWith("/remove")) present = false;
          else key.revokedAt = new Date().toISOString();
          return json({ ok: true });
        }
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json([task]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        if (url === "/api/agent-keys") return json(present ? [key] : []);
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, getByLabelText, findByRole, queryByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getByRole("button", { name: "Open settings" }));
    await fireEvent.input(getByLabelText("Name for this agent"), { target: { value: "Worker" } });
    await fireEvent.click(getByRole("button", { name: "Create key" }));
    const setup = await findByRole("region", { name: "Setup for Worker" });
    expect(setup.textContent).toContain("test-only-token");
    await fireEvent.click(getByRole("button", { name: "Done" }));
    expect(queryByRole("region", { name: "Setup for Worker" })).toBeNull();
    await waitFor(() => expect(getByRole("button", { name: "Revoke Worker" })).toBeTruthy());
    await fireEvent.click(getByRole("button", { name: "Revoke Worker" }));
    await waitFor(() => expect(getByRole("button", { name: "Remove Worker from the list" })).toBeTruthy());
    await fireEvent.click(getByRole("button", { name: "Remove Worker from the list" }));
    await waitFor(() => expect(queryByRole("button", { name: "Remove Worker from the list" })).toBeNull());
    expect(writes).toEqual(["DELETE /api/agent-keys/k1", "DELETE /api/agent-keys/k1/remove"]);
  });
});

describe("App Home and backup controls", () => {
  it("opens the new-task dialog and routes Home actions to their requested views", async () => {
    fakeApi();
    const { getAllByRole, getByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getAllByRole("button", { name: "New task" })[0]);
    expect(getByRole("dialog", { name: "Add a task" })).toBeTruthy();
    await fireEvent.keyDown(window, { key: "Escape" });
    await fireEvent.click(getByRole("button", { name: "Open board" }));
    expect(getByRole("heading", { name: "Project board" })).toBeTruthy();
  });

  it("shows a useful message when a backup import is refused", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === "/api/import") return json({ error: "This is not a Taskazi database." }, 400);
      if ((init?.method ?? "GET") !== "GET") return json({ ok: true });
      if (url === "/api/projects") return json([project]);
      if (url === "/api/projects/p1/tasks") return json([task]);
      if (url === "/api/projects/p1/canvas") return json([]);
      if (url === "/api/version") return json({ version: 1 });
      if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
      if (url === "/api/agent-keys") return json([]);
      return json({ error: "Not found" }, 404);
    });
    vi.stubGlobal("fetch", fetchMock);
    const { getByRole, getByLabelText } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getByRole("button", { name: "Open settings" }));
    const file = new File(["not sqlite"], "invalid.sqlite", { type: "application/vnd.sqlite3" });
    await fireEvent.change(getByLabelText("Backup file to import"), { target: { files: [file] } });
    await waitFor(() => expect(getByRole("alert").textContent).toContain("This is not a Taskazi database."));
  });
});

describe("App project lifecycle", () => {
  it("rejects a blank name, skips an unchanged edit and reloads a fallback after deletion", async () => {
    const second = { id: "p2", name: "Pilot", description: "" };
    let projects = [project, second];
    const requests: string[] = [];
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        requests.push(`${method} ${url}`);
        if (method === "DELETE" && url === "/api/projects/p1") {
          projects = [second];
          return json({ ok: true });
        }
        if (url === "/api/projects") return json(projects);
        if (url === "/api/projects/p1/tasks") return json([task]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/projects/p2/tasks" || url === "/api/projects/p2/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, getByLabelText, queryByLabelText } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getByRole("button", { name: "Projects" }));
    await fireEvent.click(getByRole("button", { name: "Edit Launch" }));
    await fireEvent.input(getByLabelText("Name"), { target: { value: "   " } });
    await fireEvent.click(getByRole("button", { name: "Save" }));
    await waitFor(() => expect(getByRole("alert").textContent).toContain("Project name is required"));
    expect(requests.some((request) => request === "PATCH /api/projects/p1")).toBe(false);

    await fireEvent.input(getByLabelText("Name"), { target: { value: "Launch" } });
    await fireEvent.input(getByLabelText("Description"), { target: { value: "" } });
    await fireEvent.click(getByRole("button", { name: "Save" }));
    await waitFor(() => expect(queryByLabelText("Name")).toBeNull());
    expect(requests.some((request) => request === "PATCH /api/projects/p1")).toBe(false);

    await fireEvent.click(getByRole("button", { name: "Edit Launch" }));
    await fireEvent.click(getByRole("button", { name: "Delete project" }));
    await waitFor(() => expect(requests).toContain("DELETE /api/projects/p1"));
    await waitFor(() => expect(requests).toContain("GET /api/projects/p2/tasks"));
  });
});

describe("App calendar scheduling", () => {
  it("opens a date-specific task form and saves a keyboard schedule change", async () => {
    const scheduled = { ...task, title: "Schedule me", startDate: appDateAt(2), dueDate: appDateAt(4) };
    const writes: { method: string; url: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        if (method !== "GET") {
          const body = init?.body ? JSON.parse(String(init.body)) : undefined;
          writes.push({ method, url, body });
          if (method === "PATCH" && url.endsWith("/tasks/t1")) Object.assign(scheduled, body);
          return json({ ok: true });
        }
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json([scheduled]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getAllByRole, getByRole, getByLabelText, findAllByRole, queryByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getAllByRole("button", { name: "Calendar view" })[0]);
    await fireEvent.click(getAllByRole("button", { name: /Add a task due/ })[0]);
    const taskDialog = getByRole("dialog", { name: "Add a task" });
    expect((getByLabelText("New task due date") as HTMLInputElement).value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await fireEvent.keyDown(window, { key: "Escape" });
    expect(queryByRole("dialog", { name: "Add a task" })).toBeNull();
    await fireEvent.change(getByRole("combobox", { name: "Calendar view" }), { target: { value: "timeline" } });
    await fireEvent.keyDown((await findAllByRole("button", { name: /Schedule me/ }))[0], { key: "ArrowRight" });
    await waitFor(() => expect(writes.some((write) => write.method === "PATCH" && write.url === "/api/projects/p1/tasks/t1")).toBe(true));
    expect(writes.find((write) => write.method === "PATCH")?.body).toEqual({ startDate: appDateAt(3), dueDate: appDateAt(5) });
    expect(taskDialog.isConnected).toBe(false);
  });
});

describe("App canvas saves", () => {
  it("saves a new sticky note through the shared canvas command path", async () => {
    const { writes } = fakeApi();
    const { container, getAllByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getAllByRole("button", { name: "Canvas view" })[0]);
    await fireEvent.click(container.querySelector('button[aria-label="Sticky note"]') as HTMLElement);
    const stage = container.querySelector(".wb-stage") as HTMLElement;
    appCanvasPointer(stage, "pointerdown", 300, 200);
    appCanvasPointer(stage, "pointerup", 300, 200);
    await waitFor(() => expect(writes).toContainEqual(expect.objectContaining({ method: "POST", url: "/api/projects/p1/canvas/items" })));
    expect(writes.some((write) => write.method !== "POST" && write.url.includes("/canvas/items"))).toBe(false);
  });
});

describe("App agent-key failures", () => {
  it("shows the server refusal when an agent key cannot be created", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/agent-keys" && init?.method === "POST") return json({ error: "That agent name is already in use." }, 409);
        if (url === "/api/agent-keys") return json([]);
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json([task]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        return json({ error: "Not found" }, 404);
      }),
    );
    const { getByRole, getByLabelText } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getByRole("button", { name: "Open settings" }));
    await fireEvent.input(getByLabelText("Name for this agent"), { target: { value: "Worker" } });
    await fireEvent.click(getByRole("button", { name: "Create key" }));
    await waitFor(() => expect(getByRole("alert").textContent).toContain("That agent name is already in use."));
  });
});

describe("App Projects panel actions", () => {
  it("opens project creation from the Projects panel", async () => {
    fakeApi();
    const { getByRole, findByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getByRole("button", { name: "Projects" }));
    await fireEvent.click(getByRole("button", { name: "New project" }));
    expect(await findByRole("dialog", { name: "Create a project" })).toBeTruthy();
  });
});
