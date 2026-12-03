import type { sendRequest } from "../api/client";
import { destinationAlreadyExists } from "../shared/export-destination";

export type ImportResult = { projects: number; tasks: number; canvasItems: number; skipped: string[] };

export function importSummary(result: ImportResult): string {
  const count = result.skipped.length;
  const skipped = count
    ? ` ${count} item${count === 1 ? "" : "s"} could not be read and ${count === 1 ? "was" : "were"} left out: ${result.skipped.slice(0, 3).join(" ")}`
    : "";
  return `Imported ${result.projects} project${result.projects === 1 ? "" : "s"}, ${result.tasks} tasks and ${result.canvasItems} whiteboard items.${skipped}`;
}

type SaveFilePicker = { showSaveFilePicker: (options: unknown) => Promise<FileSystemFileHandle> };

export async function saveBackup(
  win: Window,
  download: () => Promise<Response>,
  readError: (response: Response) => Promise<string>,
): Promise<string> {
  if (!("showSaveFilePicker" in win)) return "Backups need a browser with a save-file picker, such as Chrome or Edge.";
  try {
    const handle = await (win as unknown as SaveFilePicker).showSaveFilePicker({
      suggestedName: "taskazi-backup.sqlite",
      types: [{ description: "SQLite backup", accept: { "application/vnd.sqlite3": [".sqlite"] } }],
    });
    if (await destinationAlreadyExists(handle)) throw new Error("Selected destination already exists; export cancelled.");
    const response = await download();
    if (!response.ok) throw new Error(await readError(response));
    const writer = await handle.createWritable({ keepExistingData: false });
    await writer.write(await response.blob());
    await writer.close();
    return "";
  } catch (e: unknown) {
    if (e instanceof Error && e.name === "AbortError") return "";
    return e instanceof Error ? e.message : "The file could not be saved.";
  }
}

export type ImportOutcome = { result: ImportResult } | { error: string };

export async function uploadBackup(
  file: File,
  send: typeof sendRequest,
  readError: (response: Response) => Promise<string>,
): Promise<ImportOutcome> {
  const response = await send("/api/import", { method: "POST", headers: { "content-type": "application/octet-stream" }, body: file });
  if (!response) return { error: "" };
  if (!response.ok) return { error: await readError(response) };
  return { result: (await response.json()) as ImportResult };
}
