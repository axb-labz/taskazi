const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

type Layer = { inerted: HTMLElement[] };

function focusableIn(node: HTMLElement): HTMLElement[] {
  return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => !element.closest("[inert]"));
}

function inertOutside(node: HTMLElement): HTMLElement[] {
  const inerted: HTMLElement[] = [];
  let child: HTMLElement = node;
  while (child.parentElement && child !== document.body) {
    for (const sibling of Array.from(child.parentElement.children) as HTMLElement[]) {
      if (sibling === child || sibling.inert || sibling.tagName === "SCRIPT" || sibling.tagName === "STYLE") continue;
      sibling.inert = true;
      inerted.push(sibling);
    }
    child = child.parentElement;
  }
  return inerted;
}

export function trapFocus(node: HTMLElement) {
  const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const layer: Layer = { inerted: inertOutside(node) };

  const start = () => (node.querySelector<HTMLElement>("[data-autofocus]") ?? focusableIn(node)[0] ?? node).focus();
  const frame = window.setTimeout(start, 0);

  function onKeydown(event: KeyboardEvent) {
    if (event.key !== "Tab") return;
    const controls = focusableIn(node);
    if (controls.length === 0) {
      event.preventDefault();
      node.focus();
      return;
    }
    const first = controls[0];
    const last = controls[controls.length - 1];
    const active = document.activeElement;
    const inside = active instanceof Node && node.contains(active);
    if (event.shiftKey && (!inside || active === first)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (!inside || active === last)) {
      event.preventDefault();
      first.focus();
    }
  }
  document.addEventListener("keydown", onKeydown);

  return {
    destroy() {
      window.clearTimeout(frame);
      document.removeEventListener("keydown", onKeydown);
      for (const element of layer.inerted) element.inert = false;

      if (returnTo && document.contains(returnTo)) returnTo.focus();
    },
  };
}
