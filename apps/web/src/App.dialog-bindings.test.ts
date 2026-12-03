// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App.svelte";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

const project = { id: "p1", name: "Launch", description: "" };
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

async function waitForWorkspaceLoad() {
  await waitFor(() => {
    const calls = (fetch as unknown as { mock?: { calls: unknown[][] } }).mock?.calls ?? [];
    expect(calls.some(([url]) => url === "/api/projects/p1/tasks")).toBe(true);
  });
}

describe("App dialog bindings", () => {
  it("closes task and project dialogs from their own Cancel buttons", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/projects") return json([project]);
        if (url === "/api/projects/p1/tasks") return json([]);
        if (url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        if (url === "/api/agent-keys") return json([]);
        return json({ error: "Not found" });
      }),
    );

    const { getByRole, queryByRole } = render(App);
    await waitForWorkspaceLoad();

    await fireEvent.click(getByRole("button", { name: "Open create menu" }));
    await fireEvent.click(getByRole("button", { name: "Create task" }));
    await fireEvent.click(getByRole("button", { name: "Cancel" }));
    expect(queryByRole("dialog", { name: "Add a task" })).toBeNull();

    await fireEvent.click(getByRole("button", { name: "Open create menu" }));
    await fireEvent.click(getByRole("button", { name: "Create project" }));
    await fireEvent.click(getByRole("button", { name: "Cancel" }));
    expect(queryByRole("dialog", { name: "Create a project" })).toBeNull();
  });
});
