// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import QuickDialogs from "./QuickDialogs.svelte";

afterEach(cleanup);

const colourChoices = [
  { key: "slate", label: "Slate", tone: "var(--tz-hue-slate)" },
  { key: "blue", label: "Blue", tone: "var(--tz-hue-blue)" },
];

describe("QuickDialogs", () => {
  it("submits a blocker reason and closes from its explicit controls or backdrop", async () => {
    const onBlockSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const onBlockClose = vi.fn();
    const { getByRole, getByLabelText } = render(QuickDialogs, {
      props: { blockTaskId: "t1", blockTitle: "Ship the task", blockReasonDraft: "", onBlockSubmit, onBlockClose },
    });

    expect(getByRole("dialog").textContent).toContain("Ship the task stays here until the blocker is cleared.");
    await fireEvent.input(getByLabelText("What is in the way?"), { target: { value: "Waiting on review" } });
    await fireEvent.submit(getByRole("dialog").querySelector("form")!);
    expect(onBlockSubmit).toHaveBeenCalledTimes(1);
    await fireEvent.click(getByRole("button", { name: "Cancel" }));
    await fireEvent.mouseDown(getByRole("dialog"));
    expect(onBlockClose).toHaveBeenCalledTimes(2);
  });

  it("binds new-task fields, offers colour and priority choices, and reports submission", async () => {
    const onTaskSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { getByRole, getByLabelText, queryByRole } = render(QuickDialogs, {
      props: {
        taskOpen: true,
        taskDraft: "",
        taskDraftDescription: "",
        taskDraftPriority: "normal",
        taskDraftColour: "slate",
        newTaskStart: "",
        newTaskDue: "",
        colourChoices,
        onTaskSubmit,
      },
    });

    await fireEvent.input(getByRole("textbox", { name: /Task title/ }), { target: { value: "Prepare release" } });
    await fireEvent.input(getByLabelText("New task description"), { target: { value: "Write notes" } });
    await fireEvent.change(getByLabelText("New task priority"), { target: { value: "high" } });
    await fireEvent.click(getByRole("radio", { name: "Blue" }));
    await fireEvent.change(getByLabelText("New task start date"), { target: { value: "2026-11-28" } });
    await fireEvent.change(getByLabelText("New task due date"), { target: { value: "2026-11-30" } });
    await fireEvent.submit(getByRole("dialog", { name: "Add a task" }).querySelector("form")!);
    expect(onTaskSubmit).toHaveBeenCalledTimes(1);
    await fireEvent.click(getByRole("button", { name: "Cancel" }));
    expect(queryByRole("dialog", { name: "Add a task" })).toBeNull();
  });

  it("binds project fields and closes by cancel or backdrop", async () => {
    const onProjectSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const { getByRole, getByLabelText, queryByRole } = render(QuickDialogs, { props: { projectOpen: true, onProjectSubmit } });
    const dialog = getByRole("dialog", { name: "Create a project" });
    await fireEvent.input(getByRole("textbox", { name: /Project name/ }), { target: { value: "Launch" } });
    await fireEvent.input(getByLabelText("Description"), { target: { value: "Release work" } });
    await fireEvent.submit(dialog.querySelector("form")!);
    expect(onProjectSubmit).toHaveBeenCalledTimes(1);
    await fireEvent.mouseDown(dialog);
    expect(queryByRole("dialog", { name: "Create a project" })).toBeNull();
  });

  it("closes the new-task dialog when its backdrop is pressed", async () => {
    const { getByRole, queryByRole } = render(QuickDialogs, { props: { taskOpen: true } });
    await fireEvent.mouseDown(getByRole("dialog", { name: "Add a task" }));
    expect(queryByRole("dialog", { name: "Add a task" })).toBeNull();
  });
});
