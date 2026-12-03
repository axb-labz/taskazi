import { describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { databasePath } from "../src/database-path.js";

const projectRoot = fileURLToPath(new URL("../../../", import.meta.url));

describe("where the board's file is", () => {
  it("uses data/taskazi.sqlite in the project when TASKAZI_DB is not set", () => {
    expect(databasePath({})).toBe(resolve(projectRoot, "data", "taskazi.sqlite"));
  });

  it("uses the file TASKAZI_DB names", () => {
    expect(databasePath({ TASKAZI_DB: "/srv/board.sqlite" })).toBe("/srv/board.sqlite");
  });

  it("treats an empty TASKAZI_DB as not set", () => {
    expect(databasePath({ TASKAZI_DB: "" })).toBe(resolve(projectRoot, "data", "taskazi.sqlite"));
  });
});
