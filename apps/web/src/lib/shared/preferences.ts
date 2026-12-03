export type Theme = "light" | "dark";

const THEMES: readonly Theme[] = ["light", "dark"];

type Scope = {
  localStorage?: { getItem?(key: string): string | null; setItem?(key: string, value: string): void };
  matchMedia?: (query: string) => { matches: boolean } | undefined;
  document?: { documentElement?: { dataset: Record<string, string | undefined> } };
};

function savedTheme(scope: Scope): Theme | null {
  const value = scope?.localStorage?.getItem?.("taskazi-theme");
  return THEMES.find((theme) => theme === value) ?? null;
}

export function getInitialTheme(scope: Scope = globalThis): Theme {
  return savedTheme(scope) ?? (scope?.matchMedia?.("(prefers-color-scheme: dark)")?.matches ? "dark" : "light");
}

export function setTheme(scope: Scope, theme: Theme): void {
  scope?.localStorage?.setItem?.("taskazi-theme", theme);
  const root = scope?.document?.documentElement;
  if (root) root.dataset.theme = theme;
}

export type StartView = "home" | "board" | "list" | "calendar" | "canvas";

const START_VIEWS: readonly StartView[] = ["home", "board", "list", "calendar", "canvas"];

export function getStartView(scope: Scope = globalThis): StartView {
  const value = scope?.localStorage?.getItem?.("taskazi-start-view");
  return START_VIEWS.find((view) => view === value) ?? "home";
}

export function setStartView(scope: Scope, view: StartView): void {
  scope?.localStorage?.setItem?.("taskazi-start-view", view);
}
