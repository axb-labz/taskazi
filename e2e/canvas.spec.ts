import { expect, test, type APIRequestContext, type Page } from "@playwright/test";




type Item = { id: string; x: number; y: number; w: number; h: number };

async function firstProject(request: APIRequestContext, baseURL: string) {
  const [project] = await (await request.get(`${baseURL}/api/projects`)).json();
  return project.id as string;
}

async function addNote(request: APIRequestContext, baseURL: string, x: number, y: number): Promise<Item> {
  const projectId = await firstProject(request, baseURL);
  const response = await request.post(`${baseURL}/api/projects/${projectId}/canvas/items`, {
    headers: { origin: baseURL, "content-type": "application/json" },
    data: { kind: "sticky", x, y, w: 200, h: 160, text: "Keyboard note" },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()) as Item;
}

async function savedNote(request: APIRequestContext, baseURL: string, id: string): Promise<Item> {
  const projectId = await firstProject(request, baseURL);
  const items = (await (await request.get(`${baseURL}/api/projects/${projectId}/canvas`)).json()) as Item[];
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`note ${id} is not on the board`);
  return item;
}

async function openNote(page: Page, note: Item) {
  await page.goto("/");
  await page.getByRole("button", { name: "Canvas" }).first().click();
  const element = page.locator(`[data-item="${note.id}"]`);
  await expect(element).toBeVisible();
  await element.click();
  await expect(element).toHaveAttribute("aria-pressed", "true");
  return element;
}

test("arrow keys move the selected note a pixel, Shift+arrows ten pixels, and Undo steps back", async ({ page, request, baseURL }) => {
  const note = await addNote(request, baseURL!, 40, 40);
  await openNote(page, note);

  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => (await savedNote(request, baseURL!, note.id)).x).toBe(41);

  await page.keyboard.press("Shift+ArrowDown");
  await expect.poll(async () => (await savedNote(request, baseURL!, note.id)).y).toBe(50);

  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(async () => (await savedNote(request, baseURL!, note.id)).y).toBe(40);
  expect((await savedNote(request, baseURL!, note.id)).x).toBe(41);
});

test("Ctrl+Shift+arrows resize the selected note, and the note keeps its top-left corner", async ({ page, request, baseURL }) => {
  const note = await addNote(request, baseURL!, 120, 80);
  await openNote(page, note);

  await page.keyboard.press("ControlOrMeta+Shift+ArrowRight");
  await expect.poll(async () => (await savedNote(request, baseURL!, note.id)).w).toBe(201);
  const after = await savedNote(request, baseURL!, note.id);
  expect(after.x).toBe(120);
  expect(after.y).toBe(80);
});

test("dragging the corner handle resizes the note from its top-left corner", async ({ page, request, baseURL }) => {
  const note = await addNote(request, baseURL!, 300, 200);
  const element = await openNote(page, note);

  const handle = element.locator('[data-handle="se"]');
  const box = await handle.boundingBox();
  expect(box, "the corner handle is on screen").not.toBeNull();
  const startX = box!.x + box!.width / 2;
  const startY = box!.y + box!.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 60, startY + 40, { steps: 8 });
  await page.mouse.up();

  await expect.poll(async () => (await savedNote(request, baseURL!, note.id)).w).toBeGreaterThan(220);
  const after = await savedNote(request, baseURL!, note.id);
  expect(after.h).toBeGreaterThan(170);
  expect(after.x).toBe(300);
  expect(after.y).toBe(200);
});

test("Delete removes the selected note, and Undo brings it back", async ({ page, request, baseURL }) => {
  const note = await addNote(request, baseURL!, 500, 260);
  const element = await openNote(page, note);

  await page.keyboard.press("Delete");
  await expect(element).toHaveCount(0);
  await expect
    .poll(async () => {
      const projectId = await firstProject(request, baseURL!);
      const items = (await (await request.get(`${baseURL}/api/projects/${projectId}/canvas`)).json()) as Item[];
      return items.some((item) => item.id === note.id);
    })
    .toBe(false);

  await page.keyboard.press("ControlOrMeta+z");
  await expect(page.locator(`[data-item="${note.id}"]`)).toBeVisible();
  expect((await savedNote(request, baseURL!, note.id)).x).toBe(500);
});
