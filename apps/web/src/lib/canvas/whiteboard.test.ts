import { describe, expect, it } from "vitest";
import {
  boundsOf,
  brighten,
  clampZoom,
  contrastText,
  describeItem,
  fitImage,
  fitView,
  itemBox,
  itemsInBox,
  newItemId,
  normalizeHex,
  readableInk,
  resizedBox,
  rotationFor,
  screenToWorld,
  zoomAt,
  type WhiteboardItem,
  resizedItemBox,
} from "./whiteboard";

const item = (id: string, x: number, y: number, w: number, h: number): WhiteboardItem => ({
  id,
  kind: "sticky",
  x,
  y,
  w,
  h,
  z: 1,
  text: "",
  color: null,
  fill: null,
  rotation: 0,
  shape: null,
  src: null,
  taskId: null,
});

describe("whiteboard geometry", () => {
  it("keeps the point under the pointer fixed while zooming", () => {
    const view = { x: 100, y: 50, zoom: 1 };
    const before = screenToWorld(view, 400, 300);
    const next = zoomAt(view, 400, 300, 2);
    const after = screenToWorld(next, 400, 300);
    expect(next.zoom).toBe(2);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("clamps zoom to the supported range", () => {
    expect(clampZoom(0.01)).toBe(0.1);
    expect(clampZoom(12)).toBe(4);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it("selects items that touch a marquee, including lines drawn backwards", () => {
    const items = [item("a", 0, 0, 100, 100), item("b", 300, 300, 100, 100), item("line", 200, 200, -80, -80)];
    expect(itemsInBox(items, { x: 50, y: 50, w: 20, h: 20 })).toEqual(["a"]);
    expect(itemBox(items[2])).toEqual({ x: 120, y: 120, w: 80, h: 80 });
    expect(itemsInBox(items, { x: 110, y: 110, w: 20, h: 20 })).toEqual(["line"]);
  });

  it("computes bounds and a fitted view that shows everything", () => {
    const items = [item("a", 0, 0, 100, 100), item("b", 900, 500, 100, 100)];
    expect(boundsOf(items)).toEqual({ x: 0, y: 0, w: 1000, h: 600 });
    expect(boundsOf([])).toBeNull();
    const view = fitView({ x: 0, y: 0, w: 1000, h: 600 }, 1200, 800);
    expect(view.zoom).toBeLessThanOrEqual(1);
    expect(view.zoom * 1000 + view.x).toBeLessThanOrEqual(1200);
    expect(view.zoom * 600 + view.y).toBeLessThanOrEqual(800);
  });

  it("scales images down to fit without enlarging small ones", () => {
    expect(fitImage(4000, 2000, 360, 300)).toEqual({ w: 360, h: 180 });
    expect(fitImage(200, 100, 360, 300)).toEqual({ w: 200, h: 100 });
  });
});

describe("colour input", () => {
  it("accepts short and long hex codes with or without the hash, and rejects anything else", () => {
    expect(normalizeHex("#ABC")).toBe("#aabbcc");
    expect(normalizeHex("246B58")).toBe("#246b58");
    expect(normalizeHex(" #1f2937 ")).toBe("#1f2937");
    expect(normalizeHex("red")).toBeNull();
    expect(normalizeHex("#12345")).toBeNull();
  });
});

describe("rotation and text contrast", () => {
  it("points the rotate handle's angle from the centre, and snaps to 15 degrees with Shift", () => {
    expect(rotationFor({ x: 0, y: 0 }, { x: 0, y: -10 })).toBe(0);
    expect(rotationFor({ x: 0, y: 0 }, { x: 10, y: 0 })).toBe(90);
    expect(rotationFor({ x: 0, y: 0 }, { x: 10, y: 1 }, true)).toBe(90);
    expect(rotationFor({ x: 0, y: 0 }, { x: -10, y: 0 })).toBe(-90);
  });

  it("picks black or white text for readability on a fill", () => {
    expect(contrastText(null)).toBe("#202820");
    expect(contrastText("#fff1a8")).toBe("#202820");
    expect(contrastText("#246b58")).toBe("#ffffff");
    expect(contrastText("#202820")).toBe("#ffffff");
  });
});

describe("whiteboard item labels", () => {
  it("names each kind of item and strips the note's markup", () => {
    expect(describeItem({ kind: "sticky", shape: null, text: "<div>Ship the <b>draft</b></div><div>by Friday</div>" })).toBe(
      "Sticky note: Ship the draft by Friday",
    );
    expect(describeItem({ kind: "sticky", shape: null, text: "" })).toBe("Empty sticky note");
    expect(describeItem({ kind: "text", shape: null, text: "Notes &amp; ideas" })).toBe("Text: Notes & ideas");
    expect(describeItem({ kind: "shape", shape: "ellipse", text: "" })).toBe("Ellipse");
    expect(describeItem({ kind: "shape", shape: "arrow", text: "Next" })).toBe("Arrow: Next");
    expect(describeItem({ kind: "image", shape: null, text: "" })).toBe("Image");
    expect(describeItem({ kind: "task", shape: null, text: "" }, "Draft the plan")).toBe("Task card: Draft the plan");
    expect(describeItem({ kind: "task", shape: null, text: "" })).toBe("Task card, removed");
  });

  it("shortens long text so the name stays readable", () => {
    const label = describeItem({ kind: "text", shape: null, text: "word ".repeat(40) });
    expect(label.length).toBeLessThanOrEqual(90);
    expect(label.endsWith("…")).toBe(true);
  });
});

describe("whiteboard keyboard resize", () => {
  const box = { x: 0, y: 0, w: 100, h: 60 };

  it("grows and shrinks boxes, but never below the minimum size", () => {
    expect(resizedBox(box, 8, 4, false)).toEqual({ x: 0, y: 0, w: 108, h: 64 });
    expect(resizedBox(box, -500, -500, false)).toEqual({ x: 0, y: 0, w: 24, h: 24 });
  });

  it("lets a line's end point go to zero or past its start, within the limit", () => {
    expect(resizedBox(box, -100, -60, true)).toEqual({ x: 0, y: 0, w: 0, h: 0 });
    expect(resizedBox(box, -300, 0, true).w).toBe(-200);
    expect(resizedBox(box, 1_000_000, 0, true).w).toBe(100_000);
  });
});

describe("whiteboard ink in dark mode", () => {
  it("leaves every colour alone in light mode", () => {
    expect(readableInk("#202820", false)).toBe("#202820");
  });

  it("lifts dark inks so they read on the dark canvas, and keeps light colours", () => {
    const lifted = readableInk("#202820", true);
    expect(lifted).not.toBe("#202820");
    expect(contrastText(lifted)).toBe("#202820");
    expect(readableInk("#fff1a8", true)).toBe("#fff1a8");
  });

  it("mixes towards white by the given amount", () => {
    expect(brighten("#000000", 0.5)).toBe("#808080");
    expect(brighten("#ffffff", 0.5)).toBe("#ffffff");
  });
});

describe("whiteboard item ids", () => {
  it("are accepted by the server's id pattern and never repeat", () => {
    const ids = Array.from({ length: 50 }, () => newItemId());
    for (const id of ids) expect(id).toMatch(/^cv_[0-9a-f]{32}$/);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("image descriptions", () => {
  it("announces an image with its description, or as a plain image when none is given", () => {
    expect(describeItem({ kind: "image", shape: null, text: "", alt: "Pricing chart" })).toBe("Image: Pricing chart");
    expect(describeItem({ kind: "image", shape: null, text: "", alt: null })).toBe("Image");
  });
});

describe("rotated items", () => {
  const turned = {
    id: "r",
    x: 0,
    y: 0,
    w: 200,
    h: 100,
    rotation: 90,
    z: 1,
    kind: "shape" as const,
    shape: "rect" as const,
    text: "",
    color: null,
    fill: null,
    src: null,
    taskId: null,
  };

  it("does not select a turned item by the box it was drawn in, only by the outline it shows", () => {
    expect(itemsInBox([turned], { x: 0, y: 0, w: 40, h: 40 })).toEqual([]);
    expect(itemsInBox([turned], { x: 60, y: 0, w: 40, h: 40 })).toEqual(["r"]);
  });

  it("resizes a turned item so its top-left corner stays where it is on the page", () => {
    const box = resizedItemBox(turned, 0, 50);
    expect(box.w).toBeCloseTo(250);
    expect(box.h).toBeCloseTo(100);

    const theta = Math.PI / 2;
    const centreX = box.x + box.w / 2;
    const centreY = box.y + box.h / 2;
    const cornerX = centreX + (-box.w / 2) * Math.cos(theta) - (-box.h / 2) * Math.sin(theta);
    const cornerY = centreY + (-box.w / 2) * Math.sin(theta) + (-box.h / 2) * Math.cos(theta);
    expect(cornerX).toBeCloseTo(150);
    expect(cornerY).toBeCloseTo(-50);
  });
});
