// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { readImageFile } from "./whiteboard-image";

function stubBrowser(width: number, height: number, dataUrlLength = 100) {
  const close = vi.fn();
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(async () => ({ width, height, close })),
  );
  const exported: string[] = [];
  const realCreate = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation(((tag: string) => {
    if (tag !== "canvas") return realCreate(tag);
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: vi.fn() }),
      toDataURL: (type: string) => {
        exported.push(type);
        return `data:${type};base64,${"A".repeat(dataUrlLength)}`;
      },
    };
    return canvas as unknown as HTMLCanvasElement;
  }) as typeof document.createElement);
  return { close, exported };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("readImageFile", () => {
  it("refuses a file that is not a picture", async () => {
    stubBrowser(10, 10);
    await expect(readImageFile(new File(["hello"], "notes.txt", { type: "text/plain" }))).rejects.toThrow("Only image files");
  });

  it("keeps transparency for PNG, WebP and GIF, and uses JPEG for everything else", async () => {
    const { exported } = stubBrowser(100, 50);
    await readImageFile(new File(["x"], "a.png", { type: "image/png" }));
    await readImageFile(new File(["x"], "b.jpg", { type: "image/jpeg" }));
    expect(exported).toEqual(["image/png", "image/jpeg"]);
  });

  it("reports the size to place it at, and always releases the decoded picture", async () => {
    const { close } = stubBrowser(400, 200);
    const placed = await readImageFile(new File(["x"], "wide.png", { type: "image/png" }));
    expect(placed.src.startsWith("data:image/png;base64,")).toBe(true);
    expect(placed.w).toBeGreaterThan(0);
    expect(placed.h).toBeGreaterThan(0);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("gives up with a clear message when the picture stays too large after scaling down", async () => {
    const { close } = stubBrowser(4000, 4000, 2_000_000);
    await expect(readImageFile(new File(["x"], "huge.jpg", { type: "image/jpeg" }))).rejects.toThrow("too large");
    expect(close).toHaveBeenCalledTimes(1);
  });
});
