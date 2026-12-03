import { describe, expect, it } from "vitest";
import { itemStyle, statusLabel, taskBorderStyle } from "./item-view";
import type { WhiteboardItem } from "./whiteboard";

const box = { x: 10, y: 20, w: 100, h: 50 };

describe("taskBorderStyle", () => {
  it("outlines a task card in the colour it was made with", () => {
    expect(taskBorderStyle({ id: "t1", title: "Launch", status: "ready", color: "blue" })).toBe("border:2px solid var(--tz-hue-blue);");
  });

  it("keeps the stylesheet's outline for a card with no colour", () => {
    expect(taskBorderStyle({ id: "t1", title: "Launch", status: "ready", color: null })).toBe("");
    expect(taskBorderStyle({ id: "t1", title: "Launch", status: "ready" })).toBe("");
    expect(taskBorderStyle(undefined)).toBe("");
  });
});

function item(extra: Partial<WhiteboardItem>): WhiteboardItem {
  return {
    id: "i1",
    kind: "sticky",
    x: 10,
    y: 20,
    w: 100,
    h: 50,
    z: 1,
    text: "",
    color: null,
    fill: null,
    rotation: 0,
    shape: null,
    src: null,
    taskId: null,
    ...extra,
  } as WhiteboardItem;
}

describe("itemStyle", () => {
  it("places the item at its box and turns it by its rotation", () => {
    expect(itemStyle(item({ rotation: 15 }), box, false)).toContain("left:10px;top:20px;width:100px;height:50px;rotate:15deg;");
  });

  it("draws a shape with its fill, and an outline in its colour", () => {
    const style = itemStyle(item({ kind: "shape", shape: "rect", fill: "#ffd6e0", color: "#246b58" }), box, false);
    expect(style).toContain("background:#ffd6e0;");
    expect(style).toContain("border-color:");
    expect(style).not.toContain("border-color:transparent");
  });

  it("leaves a shape with no outline or fill transparent, with the page's ink as its text", () => {
    const style = itemStyle(item({ kind: "shape", shape: "rect" }), box, false);
    expect(style).toContain("background:transparent;");
    expect(style).toContain("border-color:transparent;");
    expect(style).toContain("color:var(--tz-ink);");
  });

  it("takes a shape's text colour from its outline when it has no fill", () => {
    const style = itemStyle(item({ kind: "shape", shape: "ellipse", color: "#3b5bdb" }), box, false);
    expect(style).toContain("background:transparent;");
    expect(style).not.toContain("var(--tz-ink)");
  });

  it("colours a text item by its colour, and uses the page's ink when it has none", () => {
    expect(itemStyle(item({ kind: "text" }), box, false)).toContain("color:var(--tz-ink);");
    expect(itemStyle(item({ kind: "text", color: "#a33b32" }), box, false)).not.toContain("var(--tz-ink)");
  });
});

describe("statusLabel", () => {
  it("names a task's column as the list shows it", () => {
    expect(statusLabel({ id: "t1", title: "Card", status: "ready" })).toBe("Ready");
  });
});
