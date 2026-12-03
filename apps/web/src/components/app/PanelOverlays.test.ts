// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import PanelOverlays from "./PanelOverlays.svelte";

afterEach(cleanup);

const views = [{ view: "home", label: "Home" }] as const;
const handlers = () => ({
  onSwitch: vi.fn(),
  onNewProject: vi.fn(),
  onSaveProject: vi.fn(async () => true),
  onDeleteProject: vi.fn(),
  onTheme: vi.fn(),
  onStartView: vi.fn(),
  onExport: vi.fn(),
  onImport: vi.fn(),
  onCreateAgent: vi.fn(),
  onRevokeAgent: vi.fn(),
  onRemoveAgent: vi.fn(),
  onDismissAgent: vi.fn(),
});

describe("PanelOverlays", () => {
  it("shows nothing while both panels are closed", () => {
    const { container } = render(PanelOverlays, {
      props: { projects: [], views, theme: "light", startView: "home", ...handlers() },
    });
    expect(container.querySelector(".overlay")).toBeNull();
  });

  it("opens the projects panel, and starts a new project from it", async () => {
    const props = handlers();
    const { getByRole, container } = render(PanelOverlays, {
      props: { projectsOpen: true, projects: [], views, theme: "light", startView: "home", ...props },
    });
    expect(container.querySelector(".overlay")).not.toBeNull();
    await fireEvent.click(getByRole("button", { name: /new project/i }));
    expect(props.onNewProject).toHaveBeenCalled();
  });

  it("opens the settings panel and passes its theme choice through", async () => {
    const props = handlers();
    const { getByRole } = render(PanelOverlays, {
      props: { settingsOpen: true, projects: [], views, theme: "light", startView: "home", ...props },
    });
    await fireEvent.click(getByRole("radio", { name: "Dark" }));
    expect(props.onTheme).toHaveBeenCalledWith("dark");
  });
});
