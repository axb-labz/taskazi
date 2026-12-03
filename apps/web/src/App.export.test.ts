// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App.svelte";

const { saveBackup } = vi.hoisted(() => ({ saveBackup: vi.fn(async () => "The destination was refused.") }));
vi.mock("./lib/app/backup", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./lib/app/backup")>();
  return { ...actual, saveBackup };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  saveBackup.mockClear();
  window.localStorage.clear();
});

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

async function waitForWorkspaceLoad() {
  await waitFor(() => {
    const calls = (fetch as unknown as { mock?: { calls: unknown[][] } }).mock?.calls ?? [];
    expect(calls.some(([url]) => url === "/api/projects/p1/tasks")).toBe(true);
  });
}

describe("App backup export", () => {
  it("calls the backup saver from Settings", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/projects") return json([{ id: "p1", name: "Launch", description: "" }]);
        if (url === "/api/projects/p1/tasks" || url === "/api/projects/p1/canvas") return json([]);
        if (url === "/api/version") return json({ version: 1 });
        if (url === "/api/about") return json({ version: "0.1.0", license: "AGPL-3.0-only", source: null });
        if (url === "/api/agent-keys") return json([]);
        return json({ error: "Not found" });
      }),
    );
    const { getByRole } = render(App);
    await waitForWorkspaceLoad();
    await fireEvent.click(getByRole("button", { name: "Open settings" }));
    await fireEvent.click(getByRole("button", { name: "Export backup" }));
    expect(saveBackup).toHaveBeenCalledTimes(1);
  });
});
