import { describe, expect, it, vi } from "vitest";
import { getInitialTheme, getStartView, setStartView, setTheme, type Theme } from "./preferences";

describe("Taskazi accessibility preferences", () => {
  it("prefers an explicit saved theme and falls back to system preference", () => {
    const storage = new Map<string, string>();
    const scope = {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
      matchMedia: vi.fn(() => ({ matches: true })),
    };
    expect(getInitialTheme(scope)).toBe("dark");
    storage.set("taskazi-theme", "light");
    expect(getInitialTheme(scope)).toBe("light");
  });

  it("falls back to the system theme for a saved choice that no longer exists", () => {
    const storage = new Map<string, string>([["taskazi-theme", "swiss"]]);
    expect(
      getInitialTheme({ localStorage: { getItem: (key: string) => storage.get(key) ?? null }, matchMedia: () => ({ matches: false }) }),
    ).toBe("light");
  });

  it("writes the theme preference and root data attribute", () => {
    const storage = new Map<string, string>();
    const root = { dataset: {} as Record<string, string> };
    const scope = {
      localStorage: { setItem: (key: string, value: string) => storage.set(key, value) },
      document: { documentElement: root },
    };
    setTheme(scope, "dark" as Theme);
    expect(storage.get("taskazi-theme")).toBe("dark");
    expect(root.dataset.theme).toBe("dark");
  });

  it("remembers the start page and falls back to Home for anything unknown", () => {
    const storage = new Map<string, string>();
    const scope = {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
    };
    expect(getStartView(scope)).toBe("home");
    setStartView(scope, "board");
    expect(getStartView(scope)).toBe("board");
    storage.set("taskazi-start-view", "settings");
    expect(getStartView(scope)).toBe("home");
  });
});
