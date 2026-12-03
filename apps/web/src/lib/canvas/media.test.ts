import { describe, expect, it, vi } from "vitest";
import type { WhiteboardItem } from "./whiteboard";

vi.mock("./whiteboard-image", () => ({
  readImageFile: vi.fn(async (file: File) => {
    if (file.name === "broken") throw new Error("This picture cannot be read");
    return { w: 40, h: 30, src: `data:${file.name}` };
  }),
}));

const { imageFiles, placeImages } = await import("./media");

describe("imageFiles", () => {
  it("keeps the image files and drops the rest", () => {
    const picture = new File(["x"], "a.png", { type: "image/png" });
    const text = new File(["x"], "notes.txt", { type: "text/plain" });
    expect(imageFiles([picture, text])).toEqual([picture]);
    expect(imageFiles(undefined)).toEqual([]);
  });
});

describe("placeImages", () => {
  it("places each picture, offset from the one before, and reports nothing when all are placed", async () => {
    const created: WhiteboardItem[] = [];
    const create = vi.fn(async (item: WhiteboardItem) => {
      created.push(item);
    });
    const files = [new File(["x"], "one.png", { type: "image/png" }), new File(["x"], "two.png", { type: "image/png" })];
    const message = await placeImages(files, { x: 100, y: 200 }, [], create);
    expect(message).toBe("");
    expect(created.map((item) => [item.x, item.y])).toEqual([
      [100, 200],
      [124, 224],
    ]);
    expect(created[0]).toMatchObject({ kind: "image", src: "data:one.png", w: 40, h: 30 });
  });

  it("reports the picture that could not be read and still places the others", async () => {
    const create = vi.fn(async () => {});
    const files = [new File(["x"], "broken", { type: "image/png" }), new File(["x"], "ok.png", { type: "image/png" })];
    expect(await placeImages(files, { x: 0, y: 0 }, [], create)).toBe("This picture cannot be read");
    expect(create).toHaveBeenCalledTimes(1);
  });
});
