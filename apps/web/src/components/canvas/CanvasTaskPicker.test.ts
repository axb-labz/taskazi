// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import CanvasTaskPicker from "./CanvasTaskPicker.svelte";

afterEach(cleanup);

const tasks = [
  { id: "t_1", title: "Build the pricing page" },
  { id: "t_2", title: "Confirm the Stripe tax settings" },
];

describe("CanvasTaskPicker", () => {
  it("filters by title or ID and places the chosen task", async () => {
    const onPlace = vi.fn();
    const { getByLabelText, getByRole, queryByRole } = render(CanvasTaskPicker, { props: { tasks, onPlace } });
    await fireEvent.input(getByLabelText("Search tasks"), { target: { value: "stripe" } });
    expect(queryByRole("button", { name: /Build the pricing page/ })).toBeNull();
    await fireEvent.click(getByRole("button", { name: /Confirm the Stripe tax settings/ }));
    expect(onPlace).toHaveBeenCalledWith("t_2");
  });

  it("says so when nothing matches", async () => {
    const { getByLabelText, getByText } = render(CanvasTaskPicker, { props: { tasks, onPlace: () => {} } });
    await fireEvent.input(getByLabelText("Search tasks"), { target: { value: "zzz" } });
    expect(getByText(/No task matches/)).toBeTruthy();
  });

  it("explains an empty project", () => {
    const { getByText } = render(CanvasTaskPicker, { props: { tasks: [], onPlace: () => {} } });
    expect(getByText("No tasks in this project yet.")).toBeTruthy();
  });
});
