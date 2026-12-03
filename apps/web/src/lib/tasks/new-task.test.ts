import { describe, expect, it } from "vitest";
import { newTaskRequest } from "./new-task";

const draft = { title: "  Write the page  ", description: " Short brief ", priority: "high", colour: "teal", start: "", due: "" };

describe("newTaskRequest", () => {
  it("trims the title and brief and sends the task to the inbox", () => {
    expect(newTaskRequest(draft)).toEqual({
      title: "Write the page",
      brief: "Short brief",
      priority: "high",
      color: "teal",
      status: "inbox",
    });
  });

  it("sends the dates only when they were chosen", () => {
    expect(newTaskRequest({ ...draft, start: "2026-12-01", due: "2026-12-05" })).toMatchObject({
      startDate: "2026-12-01",
      dueDate: "2026-12-05",
    });
    const onlyDue = newTaskRequest({ ...draft, due: "2026-12-05" });
    expect(onlyDue).toHaveProperty("dueDate", "2026-12-05");
    expect(onlyDue).not.toHaveProperty("startDate");
  });
});
