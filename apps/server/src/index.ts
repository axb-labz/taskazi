import { app } from "./app.js";
import { Board } from "../../../packages/domain/src/board.js";
import { databasePath } from "./database-path.js";

const host = process.env.HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 4179);
const board = new Board(databasePath());
const server = app(board, { webDir: process.env.TASKAZI_WEB_DIR });
await server.listen({ host, port });
console.log(`Taskazi at http://${host === "0.0.0.0" ? "localhost" : host}:${port}`);
