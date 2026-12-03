import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { configDefaults, defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";

const here = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: resolve(here, "apps/web"),
  plugins: [svelte()],
  server: { host: "127.0.0.1", port: 5173, proxy: { "/api": "http://127.0.0.1:4179" } },
  build: { outDir: resolve(here, "dist/web"), emptyOutDir: true },

  resolve: process.env.VITEST ? { conditions: ["browser"] } : undefined,
  test: {

    exclude: [...configDefaults.exclude, "e2e/**"],
    coverage: {
      provider: "v8",

      include: ["apps/*/src/**/*.{ts,svelte}", "packages/*/src/**/*.ts"],

      exclude: ["**/*.test.ts", "**/types.ts", "apps/web/src/main.ts", "apps/server/src/index.ts", "apps/server/src/mcp.ts"],
      reporter: ["text-summary", "text", "lcov"],

      thresholds: { lines: 95, statements: 95, branches: 84, functions: 76 },
    },
  },
});
