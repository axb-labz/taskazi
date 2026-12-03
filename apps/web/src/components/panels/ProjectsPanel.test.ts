// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import ProjectsPanel from "./ProjectsPanel.svelte";
import type { Project } from "../../lib/types";

afterEach(cleanup);

const projects: Project[] = [
  { id: "p1", name: "Website launch", description: "" },
  { id: "p2", name: "Pilot", description: "Trial run" },
];

describe("ProjectsPanel", () => {
  it("opens another project and starts a new one", async () => {
    const onSwitch = vi.fn();
    const onNew = vi.fn();
    const { getByRole, getByText } = render(ProjectsPanel, { props: { projects, currentId: "p1", onSwitch, onNew } });
    expect(getByText("Current")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: "Open" }));
    expect(onSwitch).toHaveBeenCalledWith("p2");
    await fireEvent.click(getByRole("button", { name: "New project" }));
    expect(onNew).toHaveBeenCalledTimes(1);
  });

  it("leaves edit mode only when the save went through", async () => {
    const onSave = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { getByRole, getByText, queryByText } = render(ProjectsPanel, { props: { projects, currentId: "p1", onSave } });
    await fireEvent.click(getByRole("button", { name: "Edit Pilot" }));
    await fireEvent.click(getByRole("button", { name: "Save" }));
    expect(getByText("Save")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenLastCalledWith(projects[1], "Pilot", "Trial run");
    expect(queryByText("Save")).toBeNull();
  });

  it("offers delete only when more than one project exists", async () => {
    const onDelete = vi.fn();
    const { getByRole, queryByRole } = render(ProjectsPanel, { props: { projects: [projects[0]], currentId: "p1", onDelete } });
    await fireEvent.click(getByRole("button", { name: "Edit Website launch" }));
    expect(queryByRole("button", { name: "Delete project" })).toBeNull();
  });
});
