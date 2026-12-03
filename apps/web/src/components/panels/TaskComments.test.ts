// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import TaskComments from "./TaskComments.svelte";
import type { Task } from "../../lib/types";

afterEach(cleanup);

const events = [
  { actor: "human", kind: "note", text: "Check the VAT rate with finance", at: "2026-11-26T10:00:00.000Z" },
  { actor: "agent:Claude Code", kind: "progress", text: "Layout done", at: "2026-11-26T11:00:00.000Z" },
  { actor: "agent:Claude Code", kind: "note", text: "Rate confirmed at 20%", at: "2026-11-26T12:00:00.000Z" },
] as Task["events"];

describe("TaskComments", () => {
  it("lists only the comments, newest first, under whoever left them", () => {
    const { getByText, queryByText, container } = render(TaskComments, { props: { events } });
    const names = Array.from(container.querySelectorAll(".drawer-comments-who")).map((node) => node.textContent);
    expect(names).toEqual(["Claude Code", "You"]);
    expect(getByText("Rate confirmed at 20%")).toBeTruthy();
    expect(queryByText("Layout done")).toBeNull();
  });

  it("sends a trimmed remark, and clears the form once it is saved", async () => {
    const onAddNote = vi.fn(async () => true);
    const { getByLabelText, getByRole } = render(TaskComments, { props: { events: [], onAddNote } });
    const box = getByLabelText("Comment") as HTMLTextAreaElement;
    await fireEvent.input(box, { target: { value: "  Ask about the refund policy  " } });
    await fireEvent.click(getByRole("button", { name: "Leave comment" }));
    expect(onAddNote).toHaveBeenCalledWith("Ask about the refund policy");
    expect(box.value).toBe("");
  });

  it("keeps the remark in the form when it could not be saved", async () => {
    const onAddNote = vi.fn(async () => false);
    const { getByLabelText, getByRole } = render(TaskComments, { props: { events: [], onAddNote } });
    const box = getByLabelText("Comment") as HTMLTextAreaElement;
    await fireEvent.input(box, { target: { value: "Keep me" } });
    await fireEvent.click(getByRole("button", { name: "Leave comment" }));
    expect(box.value).toBe("Keep me");
  });

  it("does not offer to send a blank remark", () => {
    const { getByLabelText, getByRole } = render(TaskComments, { props: { events: [], onAddNote: vi.fn() } });
    expect((getByRole("button", { name: "Leave comment" }) as HTMLButtonElement).disabled).toBe(true);
    expect((getByLabelText("Comment") as HTMLTextAreaElement).value).toBe("");
  });
});
