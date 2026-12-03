import { describe, expect, it } from "vitest";
import { addDays, daysBetween, localDate, localDayOf, shortDate, timeStampOf, weekStartOf } from "./dates";

describe("shared date helpers", () => {
  it("formats a local date as YYYY-MM-DD", () => {
    expect(localDate(new Date(2026, 0, 9, 23, 30))).toBe("2026-01-09");
  });

  it("does not move a day across a daylight saving change", () => {
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  });

  it("starts weeks on Sunday", () => {
    expect(weekStartOf("2026-11-25")).toBe("2026-11-22");
    expect(weekStartOf("2026-11-22")).toBe("2026-11-22");
  });

  it("shows short dates and nothing for an empty value", () => {
    expect(shortDate("2026-12-03", "en-GB")).toBe("3 Dec");
    expect(shortDate("")).toBe("");
  });
});

describe("localDayOf", () => {
  it("gives the viewer's local day for an activity timestamp, whatever the time zone", () => {
    const lateLocal = new Date(2026, 10, 20, 23, 30).toISOString();
    expect(localDayOf(lateLocal)).toBe("2026-11-20");
  });
});

describe("timeStampOf", () => {
  it("gives a short day and the time, and nothing for an empty value", () => {
    expect(timeStampOf("")).toBe("");

    expect(timeStampOf(new Date(2026, 10, 26, 12).toISOString(), "en-GB")).toMatch(/26 Nov, \d{2}:\d{2}/);
  });
});
