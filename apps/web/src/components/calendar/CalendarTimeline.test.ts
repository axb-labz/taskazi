// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import CalendarTimeline from "./CalendarTimeline.svelte";

afterEach(cleanup);

describe("CalendarTimeline", () => {
  it("explains when no dated task falls in the weeks shown", () => {
    const { getByRole, getByText } = render(CalendarTimeline, { props: { bars: [], slots: [], segments: [] } });
    expect(getByRole("region", { name: /Task timeline/ })).toBeTruthy();
    expect(getByText(/Nothing with a date falls in these four weeks/)).toBeTruthy();
  });
});
