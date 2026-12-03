


import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const folder = mkdtempSync(join(tmpdir(), "taskazi-e2e-"));
const MAIN_PORT = 4199;
const SCREENS_PORT = 4198;

function serverFor(port: number, name: string) {
  return {
    command: "node_modules/.bin/tsx apps/server/src/index.ts",
    url: `http://127.0.0.1:${port}/api/version`,
    reuseExistingServer: false,
    timeout: 60_000,
    env: { TASKAZI_DB: join(folder, `${name}.sqlite`), PORT: String(port), TASKAZI_WEB_DIR: "dist/web" },
  };
}

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      testIgnore: "**/screens.spec.ts",
      use: { ...devices["Desktop Chrome"], baseURL: `http://127.0.0.1:${MAIN_PORT}` },
    },
    {
      name: "screens",
      testMatch: "**/screens.spec.ts",
      use: { ...devices["Desktop Chrome"], baseURL: `http://127.0.0.1:${SCREENS_PORT}` },
    },
  ],
  webServer: [serverFor(MAIN_PORT, "board"), serverFor(SCREENS_PORT, "screens")],
});
