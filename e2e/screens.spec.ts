import { expect, test } from "@playwright/test";






const FIXED_NOW = new Date(2026, 10, 15, 12, 0);
const PICTURE = { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01 } as const;
const TITLES = ["Draft the launch note", "Check the backups", "Review the canvas"];

const CARD_IDS = /^t_[0-9a-f]+$/;
const boardPicture = (page: import("@playwright/test").Page) => ({ ...PICTURE, mask: [page.getByText(CARD_IDS)] });

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ request, baseURL }) => {
  const headers = { origin: baseURL!, "content-type": "application/json" };
  const [project] = await (await request.get(`${baseURL}/api/projects`)).json();
  for (const title of TITLES) {
    const response = await request.post(`${baseURL}/api/projects/${project.id}/tasks`, { headers, data: { title } });
    expect(response.ok()).toBe(true);
  }
  const note = await request.post(`${baseURL}/api/projects/${project.id}/canvas/items`, {
    headers,
    data: { kind: "sticky", x: 60, y: 60, w: 220, h: 160, text: "Launch checklist" },
  });
  expect(note.ok()).toBe(true);
});

async function open(page: import("@playwright/test").Page, view: string) {
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto("/");
  await page.getByRole("button", { name: view }).click();
}

test("the board view", async ({ page }) => {
  await open(page, "Board view");
  await expect(page.getByText(TITLES[0]).first()).toBeVisible();
  await expect(page).toHaveScreenshot("board.png", boardPicture(page));
});

test("the list view", async ({ page }) => {
  await open(page, "List view");
  await expect(page.getByText(TITLES[0]).first()).toBeVisible();
  await expect(page).toHaveScreenshot("list.png", boardPicture(page));
});

test("the calendar view", async ({ page }) => {
  await open(page, "Calendar view");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveScreenshot("calendar.png", PICTURE);
});

test("the whiteboard", async ({ page }) => {
  await open(page, "Canvas view");
  await expect(page.getByRole("button", { name: "Sticky note: Launch checklist" })).toBeVisible();
  await expect(page).toHaveScreenshot("canvas.png", PICTURE);
});

test("the settings panel", async ({ page }) => {
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto("/");
  await page.getByRole("button", { name: "Open settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await expect(settings).toBeVisible();
  await expect(settings).toHaveScreenshot("settings.png", PICTURE);
});

test.describe("at phone width", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the board view on a phone", async ({ page }) => {
    await open(page, "Board view");
    await expect(page.getByText(TITLES[0]).first()).toBeVisible();
    await expect(page).toHaveScreenshot("board-phone.png", boardPicture(page));
  });

  test("the whiteboard on a phone", async ({ page }) => {
    await open(page, "Canvas view");
    await expect(page.getByRole("button", { name: "Sticky note: Launch checklist" })).toBeVisible();
    await expect(page).toHaveScreenshot("canvas-phone.png", PICTURE);
  });
});
