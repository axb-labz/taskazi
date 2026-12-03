import { describe, expect, it } from "vitest";
import { Board, GUARDED_METHODS } from "../src/board.js";

const READ_METHODS = [
  "agentForToken",
  "exportDatabase",
  "getTask",
  "list",
  "listAgentKeys",
  "listCanvas",
  "listCanvasHistory",
  "listReady",
  "project",
  "search",
];
const INTERNAL_METHODS = [
  "adoptProjects",
  "buildTask",
  "canvasTaskExists",
  "event",
  "logCanvas",
  "nextPosition",
  "record",
  "reload",
  "relocate",
  "requireOpen",
  "save",
  "withVersion",
];

function methodNames(): string[] {
  const names = new Set<string>();
  for (let proto: object | null = Board.prototype; proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto)) {
    for (const name of Object.getOwnPropertyNames(proto)) if (name !== "constructor") names.add(name);
  }
  return [...names];
}

describe("Board method guard", () => {
  it("classifies every method as guarded, read-only or internal", () => {
    const unclassified = methodNames().filter(
      (name) => !(GUARDED_METHODS as readonly string[]).includes(name) && !READ_METHODS.includes(name) && !INTERNAL_METHODS.includes(name),
    );
    expect(unclassified).toEqual([]);
  });

  it("names no method in the lists that Board does not have", () => {
    const names = methodNames();
    const missing = [...GUARDED_METHODS, ...READ_METHODS, ...INTERNAL_METHODS].filter((name) => !names.includes(name));
    expect(missing).toEqual([]);
  });

  it("lists each guarded method once", () => {
    expect(new Set(GUARDED_METHODS).size).toBe(GUARDED_METHODS.length);
  });
});
