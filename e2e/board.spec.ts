import { expect, test } from "@playwright/test";


async function seed(request: import("@playwright/test").APIRequestContext, baseURL: string) {
  const headers = { origin: baseURL, "content-type": "application/json" };
  const projects = await (await request.get(`${baseURL}/api/projects`)).json();
  const projectId = projects[0].id as string;
  await request.post(`${baseURL}/api/projects/${projectId}/canvas/items`, {
    headers,
    data: { kind: "sticky", x: 40, y: 40, w: 200, h: 160, text: "Launch checklist" },
  });
  return projectId;
}

test("the page loads under its content security policy, with no errors", async ({ page, request, baseURL }) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  page.on("pageerror", (error) => problems.push(error.message));
  const response = await request.get(`${baseURL}/`);
  expect(response.headers()["content-security-policy"]).toContain("script-src 'self'");
  await seed(request, baseURL!);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /My Taskazi board|Taskazi/ }).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(problems).toEqual([]);
});

test("an agent key is created in Settings, and its token is shown once", async ({ page, baseURL }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByLabel("Name for this agent").fill("Claude Code");
  await settings.getByRole("button", { name: "Create key" }).click();
  await expect(settings.getByText("Copy this key now.")).toBeVisible();
  await expect(settings.getByText("claude mcp add --transport http taskazi")).toBeVisible();
  await settings.getByRole("button", { name: "Done" }).click();
  await expect(settings.getByText("Copy this key now.")).toHaveCount(0);
  await expect(settings.getByRole("list", { name: "Connected agents" }).getByText("Claude Code")).toBeVisible();
  void baseURL;
});

test("the whiteboard's History lists who changed it, beside Undo and Redo", async ({ page, request, baseURL }) => {
  await seed(request, baseURL!);
  await page.goto("/");
  await page.getByRole("button", { name: "Canvas" }).first().click();
  const toolbar = page.getByRole("toolbar", { name: "Zoom and history" });
  await expect(toolbar.getByRole("button", { name: "Undo" })).toBeVisible();
  await toolbar.getByRole("button", { name: "History" }).click();
  const panel = page.getByRole("region", { name: "Whiteboard history" });

  await expect(panel.getByText('Added a sticky note: "Launch checklist"').first()).toBeVisible();

  await expect(panel.getByText("You", { exact: true }).first()).toBeVisible();
});

test("the whiteboard controls sit on the right of the page", async ({ page, request, baseURL }) => {
  await seed(request, baseURL!);
  await page.goto("/");
  await page.getByRole("button", { name: "Canvas" }).first().click();
  const bar = await page.getByRole("toolbar", { name: "Zoom and history" }).boundingBox();
  const viewport = page.viewportSize()!;
  expect(bar).not.toBeNull();
  expect(bar!.x + bar!.width).toBeGreaterThan(viewport.width - 40);
});

test("the new task dialog uses the soft field borders, with ink only on the filled action", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Open create menu" }).click();
  await page.getByRole("button", { name: "Create task" }).click();
  const dialog = page.locator(".quick-dialog").first();
  await expect(dialog).toBeVisible();
  const borders = await dialog.evaluate((form) =>
    [form, ...form.querySelectorAll("input, textarea, select, button")].map((el) => ({
      name: el.tagName.toLowerCase() + (el.classList.contains("primary") ? ".primary" : ""),
      color: getComputedStyle(el).borderTopColor,
    })),
  );
  const soft = "rgb(210, 210, 208)";
  const ink = "rgb(0, 0, 0)";
  for (const entry of borders) {
    if (entry.name === "button.primary") expect(entry.color, "the filled action keeps its ink border").toBe(ink);
    else if (entry.name === "button") continue;
    else expect(entry.color, `${entry.name} border`).toBe(soft);
  }
});

test("fields across the app use the soft border, not the ink outline", async ({ page, request, baseURL }) => {
  await seed(request, baseURL!);
  const [project] = await (await request.get(`${baseURL}/api/projects`)).json();
  await request.post(`${baseURL}/api/projects/${project.id}/tasks`, {
    headers: { origin: baseURL!, "content-type": "application/json" },
    data: { title: "Picker task" },
  });
  const borderOf = (locator: import("@playwright/test").Locator) => locator.evaluate((el) => getComputedStyle(el).borderTopColor);
  const soft = "rgb(210, 210, 208)";
  await page.goto("/");
  await page.getByRole("button", { name: "Open settings" }).click();
  await expect(borderOf(page.getByLabel("Name for this agent"))).resolves.toBe(soft);
  await page.getByRole("button", { name: "Close settings" }).click();
  await page.getByRole("button", { name: "Board view" }).click();
  await page.getByRole("button", { name: "+ Add a task" }).first().click();
  await expect(borderOf(page.getByRole("textbox", { name: /^New task in/ }))).resolves.toBe(soft);
  await page.getByRole("button", { name: "Calendar view" }).click();
  await expect(borderOf(page.getByRole("combobox", { name: "Calendar view" }))).resolves.toBe(soft);
  await page.getByRole("button", { name: "Canvas view" }).click();
  await page.getByRole("button", { name: "Task card" }).click();
  await page.mouse.click(500, 420);
  await expect(borderOf(page.getByRole("searchbox", { name: "Search tasks" }))).resolves.toBe(soft);
});

test.describe("the add task dialog in dark mode", () => {
  test.use({ colorScheme: "dark" });

  test("the date fields take the dark surface, and the priorities are written with a capital", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open create menu" }).click();
    await page.getByRole("button", { name: "Create task" }).click();
    const dialog = page.locator(".quick-dialog").first();
    await expect(dialog).toBeVisible();
    for (const name of ["New task start date", "New task due date"]) {
      const background = await dialog.getByLabel(name).evaluate((field) => getComputedStyle(field).backgroundColor);
      expect(background, `${name} background in dark mode`).toBe("rgb(12, 12, 12)");
    }
    const options = await dialog.getByLabel("New task priority").locator("option").allTextContents();
    expect(options).toEqual(["Low", "Normal", "High", "Urgent"]);
  });
});
