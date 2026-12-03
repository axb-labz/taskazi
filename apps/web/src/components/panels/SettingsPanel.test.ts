// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import SettingsPanel from "./SettingsPanel.svelte";

afterEach(cleanup);

const views = [
  { view: "home", label: "Home" },
  { view: "board", label: "Board" },
];

describe("SettingsPanel", () => {
  it("reports the theme and start page the user picks", async () => {
    const onTheme = vi.fn();
    const onStartView = vi.fn();
    const { getByRole } = render(SettingsPanel, { props: { views, theme: "light", startView: "home", onTheme, onStartView } });
    expect(getByRole("radio", { name: "Light" }).getAttribute("aria-checked")).toBe("true");
    await fireEvent.click(getByRole("radio", { name: "Dark" }));
    expect(onTheme).toHaveBeenCalledWith("dark");
    await fireEvent.click(getByRole("radio", { name: "Board" }));
    expect(onStartView).toHaveBeenCalledWith("board");
  });

  it("starts an export from the backup section", async () => {
    const onExport = vi.fn();
    const { getByRole } = render(SettingsPanel, { props: { views, onExport } });
    await fireEvent.click(getByRole("button", { name: "Export backup" }));
    expect(onExport).toHaveBeenCalledTimes(1);
  });

  it("hands the chosen backup file to the app and shows what the import reported", async () => {
    const onImport = vi.fn();
    const { getByLabelText, getByRole } = render(SettingsPanel, {
      props: { views, onImport, importStatus: "Imported 1 project, 4 tasks and 2 whiteboard items." },
    });
    const file = new File(["x"], "backup.sqlite", { type: "application/vnd.sqlite3" });
    await fireEvent.change(getByLabelText("Backup file to import"), { target: { files: [file] } });
    expect(onImport).toHaveBeenCalledWith(file);
    expect(getByRole("status").textContent).toContain("Imported 1 project, 4 tasks and 2 whiteboard items.");
  });
});

describe("Settings: agents", () => {
  const key = { id: "ak_1", name: "Codex", createdAt: "2026-11-26T10:00:00Z" };

  it("creates a key from the name typed, and clears the field", async () => {
    const onCreateAgent = vi.fn();
    const { getByLabelText, getByRole } = render(SettingsPanel, { props: { views, onCreateAgent } });
    const input = getByLabelText("Name for this agent") as HTMLInputElement;
    await fireEvent.input(input, { target: { value: "  Codex  " } });
    await fireEvent.click(getByRole("button", { name: "Create key" }));
    expect(onCreateAgent).toHaveBeenCalledWith("Codex");
    expect(input.value).toBe("");
  });

  it("shows a new key's token with the setup for each client, and says it is shown once", () => {
    const token = "tzk_placeholder_for_test";
    const { getByText, getByRole, getByLabelText } = render(SettingsPanel, {
      props: { views, newAgent: { name: "Claude Code", token } },
    });
    expect(getByText("Copy this key now.", { exact: false })).toBeTruthy();
    expect(getByText(token)).toBeTruthy();
    expect(getByLabelText("Copy Claude Code").textContent).toBe("Copy");
    const commands = Array.from(document.querySelectorAll("pre")).map((node) => node.textContent ?? "");
    expect(commands.some((text) => text.startsWith("claude mcp add --transport http taskazi"))).toBe(true);
    expect(commands.some((text) => text.includes("codex mcp add taskazi"))).toBe(true);
    expect(commands.some((text) => text.includes("Track work on the Taskazi board"))).toBe(true);
    expect(getByRole("button", { name: "Done" })).toBeTruthy();
  });

  it("revokes a key from its row", async () => {
    const onRevokeAgent = vi.fn();
    const { getByRole } = render(SettingsPanel, { props: { views, agentKeys: [key], onRevokeAgent } });
    await fireEvent.click(getByRole("button", { name: "Revoke Codex" }));
    expect(onRevokeAgent).toHaveBeenCalledWith(key);
  });

  it("marks a revoked key as revoked and offers no revoke button", () => {
    const { getByText, queryByRole } = render(SettingsPanel, {
      props: { views, agentKeys: [{ ...key, revokedAt: "2026-11-27T10:00:00Z" }] },
    });
    expect(getByText("Revoked")).toBeTruthy();
    expect(queryByRole("button", { name: "Revoke Codex" })).toBeNull();
  });
});

describe("Settings: about", () => {
  it("says which version and licence this copy is, and links to its source when one is set", () => {
    const { getByText, getByRole } = render(SettingsPanel, {
      props: { views, about: { version: "0.1.0", license: "AGPL-3.0-only", source: "https://example.org/taskazi" } },
    });
    expect(getByText("Taskazi 0.1.0. Free software under the AGPL-3.0-only licence.")).toBeTruthy();
    expect(getByRole("link", { name: "Source code for this copy" }).getAttribute("href")).toBe("https://example.org/taskazi");
  });

  it("offers no source link when the person running the copy has not set one", () => {
    const { queryByRole } = render(SettingsPanel, {
      props: { views, about: { version: "0.1.0", license: "AGPL-3.0-only", source: null } },
    });
    expect(queryByRole("link", { name: "Source code for this copy" })).toBeNull();
  });

  it("says so when the version cannot be read", () => {
    const { getByText } = render(SettingsPanel, { props: { views, about: null } });
    expect(getByText("Version information is not available right now.")).toBeTruthy();
  });
});
