import { describe, expect, it } from "vitest";
import { Board } from "../src/board.js";

describe("agent key names", () => {
  it("refuses a second key with the same name, ignoring case and surrounding spaces", () => {
    const board = new Board(":memory:");
    board.createAgentKey("Claude Code");
    expect(() => board.createAgentKey(" claude code ")).toThrow("An agent key with this name already exists");
    expect(board.listAgentKeys()).toHaveLength(1);
    board.db.close();
  });

  it("keeps a name taken while its key is only revoked, because its history still carries the name", () => {
    const board = new Board(":memory:");
    const key = board.createAgentKey("Codex");
    board.revokeAgentKey(key.id);
    expect(() => board.createAgentKey("Codex")).toThrow("An agent key with this name already exists");
    board.db.close();
  });
});
