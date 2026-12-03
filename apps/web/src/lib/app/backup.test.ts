import { describe, expect, it, vi } from "vitest";
import { importSummary, saveBackup, uploadBackup } from "./backup";

const summary = { projects: 1, tasks: 2, canvasItems: 3, skipped: [] as string[] };

describe("importSummary", () => {
  it("says what was added", () => {
    expect(importSummary(summary)).toBe("Imported 1 project, 2 tasks and 3 whiteboard items.");
  });

  it("names up to three skipped items, in the singular or the plural", () => {
    expect(importSummary({ ...summary, skipped: ["a card"] })).toContain("1 item could not be read and was left out: a card");
    const many = importSummary({ ...summary, projects: 2, skipped: ["a", "b", "c", "d"] });
    expect(many).toContain("Imported 2 projects");
    expect(many).toContain("4 items could not be read and were left out: a b c");
    expect(many.endsWith("left out: a b c")).toBe(true);
  });
});

function fileHandle(options: { exists?: boolean; writeFails?: boolean } = {}) {
  const write = vi.fn(async () => {});
  const close = vi.fn(async () => {});
  const handle = {
    getFile: vi.fn(async () => {
      if (options.exists) return {};
      throw Object.assign(new Error("gone"), { name: "NotFoundError" });
    }),
    createWritable: vi.fn(async () => {
      if (options.writeFails) throw new Error("disk full");
      return { write, close };
    }),
  };
  return { handle, write, close };
}

const pickerWindow = (picker: () => Promise<unknown>) => ({ showSaveFilePicker: vi.fn(picker) }) as unknown as Window;
const ok = () => new Response("backup bytes", { status: 200 });

describe("saveBackup", () => {
  it("explains that the browser has no save picker", async () => {
    const message = await saveBackup(
      {} as Window,
      async () => ok(),
      async () => "x",
    );
    expect(message).toContain("save-file picker");
  });

  it("writes the export to the chosen file and reports no error", async () => {
    const { handle, write, close } = fileHandle();
    const win = pickerWindow(async () => handle);
    expect(
      await saveBackup(
        win,
        async () => ok(),
        async () => "x",
      ),
    ).toBe("");
    expect(write).toHaveBeenCalled();
    expect(close).toHaveBeenCalled();
  });

  it("stays quiet when the person closes the picker", async () => {
    const win = pickerWindow(async () => {
      throw Object.assign(new Error("closed"), { name: "AbortError" });
    });
    expect(
      await saveBackup(
        win,
        async () => ok(),
        async () => "x",
      ),
    ).toBe("");
  });

  it("refuses to overwrite a file that already exists", async () => {
    const { handle, write } = fileHandle({ exists: true });
    const message = await saveBackup(
      pickerWindow(async () => handle),
      async () => ok(),
      async () => "x",
    );
    expect(message).toBe("Selected destination already exists; export cancelled.");
    expect(write).not.toHaveBeenCalled();
  });

  it("shows the server's reason when the export is refused", async () => {
    const { handle } = fileHandle();
    const message = await saveBackup(
      pickerWindow(async () => handle),
      async () => new Response("no", { status: 500 }),
      async () => "The export failed",
    );
    expect(message).toBe("The export failed");
  });

  it("shows the write's own reason, or a plain one when the failure is not an error", async () => {
    const failing = fileHandle({ writeFails: true });
    expect(
      await saveBackup(
        pickerWindow(async () => failing.handle),
        async () => ok(),
        async () => "x",
      ),
    ).toBe("disk full");
    expect(
      await saveBackup(
        pickerWindow(async () => {
          throw "not an error";
        }),
        async () => ok(),
        async () => "x",
      ),
    ).toBe("The file could not be saved.");
  });
});

describe("uploadBackup", () => {
  const file = new File(["bytes"], "backup.sqlite");

  it("returns what the server imported", async () => {
    const send = vi.fn(async () => new Response(JSON.stringify(summary), { status: 200 }));
    expect(await uploadBackup(file, send, async () => "x")).toEqual({ result: summary });
    expect(send).toHaveBeenCalledWith("/api/import", expect.objectContaining({ method: "POST", body: file }));
  });

  it("returns the server's reason when it refuses the file", async () => {
    const send = vi.fn(async () => new Response("no", { status: 400 }));
    expect(await uploadBackup(file, send, async () => "This file is not a Taskazi backup.")).toEqual({
      error: "This file is not a Taskazi backup.",
    });
  });

  it("returns no message when the API never answers", async () => {
    expect(
      await uploadBackup(
        file,
        vi.fn(async () => null),
        async () => "x",
      ),
    ).toEqual({ error: "" });
  });
});
