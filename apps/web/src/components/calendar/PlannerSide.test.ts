// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import PlannerSide from "./PlannerSide.svelte";
import type { SidebarSummary } from "../../lib/calendar/calendar-view";

afterEach(cleanup);

const summary: SidebarSummary = {
  overdue: 1,
  dueSoon: 2,
  blocked: 1,
  inProgress: 3,
  unscheduled: 1,
  completedWeek: 4,
  totalActive: 9,
  unscheduledItems: [{ id: "u1", title: "Find a venue", detail: "Nothing scheduled", tone: "planned" }],
  columns: [
    { key: "inbox", label: "To do", count: 2 },
    { key: "in_progress", label: "In progress", count: 3 },
  ],
};

describe("PlannerSide", () => {
  it("shows the counts and the work without dates", async () => {
    const onTaskSelect = vi.fn();
    const { getByText, getByRole } = render(PlannerSide, { props: { summary, kicker: "Wednesday 26 November", onTaskSelect } });
    expect(getByText("Wednesday 26 November")).toBeTruthy();
    expect(getByText("9 active · 4 completed this week")).toBeTruthy();
    await fireEvent.click(getByRole("button", { name: /Find a venue/ }));
    expect(onTaskSelect).toHaveBeenCalledWith("u1");
  });

  it("describes where the work sits for screen readers", () => {
    const { getByRole } = render(PlannerSide, { props: { summary, kicker: "", onTaskSelect: () => {} } });
    expect(getByRole("img", { name: "To do 2, In progress 3" })).toBeTruthy();
  });
});
