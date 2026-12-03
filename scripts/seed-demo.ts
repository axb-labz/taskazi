



import { existsSync, copyFileSync, mkdirSync, rmSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Board } from "../packages/domain/src/board.js";
import { seedDemoBoard } from "../packages/domain/src/demo.js";
import { databasePath } from "../apps/server/src/database-path.js";

const path = databasePath();

if (existsSync(path)) {

  const old = new DatabaseSync(path);
  old.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  old.close();
  const stamp = new Date()
    .toISOString()
    .replace(/\.\d+Z$/, "")
    .replace(/[-:]/g, "")
    .replace("T", "-");
  const backup = join(dirname(path), `${basename(path, extname(path))}-before-seed-${stamp}${extname(path)}`);
  copyFileSync(path, backup);
  rmSync(path, { force: true });
  rmSync(`${path}-wal`, { force: true });
  rmSync(`${path}-shm`, { force: true });
  console.log(`Backed up the old board to ${backup}`);
}

mkdirSync(dirname(path), { recursive: true });
const board = new Board(path);
const counts = seedDemoBoard(board);
board.db.close();
console.log(`Seeded ${counts.projects} projects, ${counts.tasks} cards and ${counts.canvasItems} whiteboard items in ${path}`);
