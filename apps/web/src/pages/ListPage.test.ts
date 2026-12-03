// @vitest-environment jsdom
import { cleanup, fireEvent, render } from "@testing-library/svelte";
import { afterEach, describe, expect, it } from "vitest";
import ListPage from "./ListPage.svelte";

afterEach(cleanup);

const tasks = [
  { id: "b", title: "Bravo", status: "ready", priority: "low", color: "blue", dueDate: "2026-12-05" },
  { id: "a", title: "Alpha", status: "review", priority: "urgent", color: "teal", dueDate: "2026-12-01" },
];

describe("ListPage", () => {
  it("sorts by a column when its header is pressed, and turns the order over on a second press", async () => {
    const { getByRole, container } = render(ListPage, { props: { projectName: "Launch", tasks } });
    const titlesInOrder = () => Array.from(container.querySelectorAll(".task-title")).map((node) => node.textContent?.trim());
    expect(titlesInOrder()).toEqual(["Alpha", "Bravo"]);
    await fireEvent.click(getByRole("button", { name: /^Task/ }));
    expect(titlesInOrder()).toEqual(["Alpha", "Bravo"]);
    await fireEvent.click(getByRole("button", { name: /^Task/ }));
    expect(titlesInOrder()).toEqual(["Bravo", "Alpha"]);
  });

  it("filters rows by status from the underlined tabs", async () => {
    const { getByRole, container } = render(ListPage, { props: { projectName: "Launch", tasks } });
    await fireEvent.click(getByRole("button", { name: /^Review/ }));
    expect(Array.from(container.querySelectorAll(".task-title")).map((node) => node.textContent?.trim())).toEqual(["Alpha"]);
  });

  it("shows the sort direction on the heading the page is sorted by", async () => {
    const { getByRole, container } = render(ListPage, { props: { projectName: "Launch", tasks } });
    const dueHeading = container.querySelector("th.col-due");
    expect(dueHeading?.getAttribute("aria-sort")).toBe("ascending");
    await fireEvent.click(getByRole("button", { name: /^Due/ }));
    expect(dueHeading?.getAttribute("aria-sort")).toBe("descending");
  });

  it("keeps only the tasks of the chosen colour", async () => {
    const { getByRole, container } = render(ListPage, { props: { projectName: "Launch", tasks } });
    await fireEvent.click(getByRole("radio", { name: /^Blue/ }));
    expect(Array.from(container.querySelectorAll(".task-title")).map((node) => node.textContent?.trim())).toEqual(["Bravo"]);
  });
});
