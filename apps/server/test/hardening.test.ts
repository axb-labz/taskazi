import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app } from "../src/app.js";
import { requestLimiter } from "../src/limits.js";
import { Board } from "../../../packages/domain/src/board.js";

const cleanups: (() => void | Promise<void>)[] = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()!();
});

function board() {
  const store = new Board(":memory:");
  cleanups.push(() => store.db.close());
  return store;
}

describe("agent request limit", () => {
  it("answers a busy agent with 429 and a wait, and leaves other agents alone", async () => {
    const store = board();
    const project = store.projects[0];
    const busy = store.createAgentKey("Busy agent");
    const calm = store.createAgentKey("Calm agent");
    const f = app(store, { agentRequestsPerMinute: 3 });
    cleanups.push(() => f.close());
    const get = (token: string) =>
      f.inject({ method: "GET", url: `/api/agent/${project.id}/board`, headers: { authorization: `Bearer ${token}` } });
    for (let i = 0; i < 3; i++) expect((await get(busy.token)).statusCode).toBe(200);
    const refused = await get(busy.token);
    expect(refused.statusCode).toBe(429);
    expect(Number(refused.headers["retry-after"])).toBeGreaterThan(0);
    expect(refused.json().error).toContain("too quickly");
    expect((await get(calm.token)).statusCode).toBe(200);
  });

  it("does not count requests that carry no valid credential", async () => {
    const store = board();
    const project = store.projects[0];
    const key = store.createAgentKey("Agent");
    const f = app(store, { agentRequestsPerMinute: 2 });
    cleanups.push(() => f.close());
    for (let i = 0; i < 5; i++) {
      expect(
        (await f.inject({ method: "GET", url: `/api/agent/${project.id}/board`, headers: { authorization: "Bearer nope" } })).statusCode,
      ).toBe(401);
    }
    expect(
      (await f.inject({ method: "GET", url: `/api/agent/${project.id}/board`, headers: { authorization: `Bearer ${key.token}` } }))
        .statusCode,
    ).toBe(200);
    expect(
      (await f.inject({ method: "GET", url: `/api/agent/${project.id}/board`, headers: { authorization: `Bearer ${key.token}` } }))
        .statusCode,
    ).toBe(200);
  });

  it("starts a fresh allowance once the window has passed", () => {
    let time = 0;
    const limiter = requestLimiter(2, 60_000, () => time);
    expect([limiter.take("a"), limiter.take("a")]).toEqual([null, null]);
    expect(limiter.take("a")).toBe(60);
    time = 30_000;
    expect(limiter.take("a")).toBe(30);
    time = 60_000;
    expect(limiter.take("a")).toBeNull();
  });
});

describe("security headers", () => {
  it("sends a content security policy and the other headers with every response", async () => {
    const store = board();
    const folder = mkdtempSync(join(tmpdir(), "taskazi-csp-"));
    cleanups.push(() => rmSync(folder, { recursive: true, force: true }));
    writeFileSync(join(folder, "index.html"), "<!doctype html><title>Taskazi</title>");
    const f = app(store, { webDir: folder });
    cleanups.push(() => f.close());
    for (const url of ["/", "/api/version"]) {
      const response = await f.inject({ method: "GET", url });
      const policy = String(response.headers["content-security-policy"]);
      expect(policy).toContain("default-src 'self'");
      expect(policy).toContain("script-src 'self'");
      expect(policy).not.toContain("'unsafe-eval'");
      expect(policy).toContain("frame-ancestors 'none'");
      expect(response.headers["x-content-type-options"]).toBe("nosniff");
      expect(response.headers["referrer-policy"]).toBe("no-referrer");
    }
  });
});

describe("about", () => {
  it("reports the version and licence, with no source link until one is configured", async () => {
    const store = board();
    const f = app(store, { sourceUrl: undefined });
    cleanups.push(() => f.close());
    const about = (await f.inject({ method: "GET", url: "/api/about" })).json();
    expect(about).toEqual({ name: "Taskazi", version: "0.1.0", license: "AGPL-3.0-only", source: null });
  });

  it("links to the source when the person running the copy has set one, and only for web addresses", async () => {
    const store = board();
    const linked = app(store, { sourceUrl: "https://example.org/taskazi" });
    cleanups.push(() => linked.close());
    expect((await linked.inject({ method: "GET", url: "/api/about" })).json().source).toBe("https://example.org/taskazi");
    const unsafe = app(store, { sourceUrl: "javascript:alert(1)" });
    cleanups.push(() => unsafe.close());
    expect((await unsafe.inject({ method: "GET", url: "/api/about" })).json().source).toBeNull();
  });
});
