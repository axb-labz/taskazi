const ALLOWED = new Set(["b", "strong", "i", "em", "u", "span", "font", "br", "div", "p"]);
const TAG = /<(\/?)([A-Za-z][A-Za-z0-9]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;
const HEX6 = /^#[0-9a-f]{6}$/;
const MAX_TEXT = 5000;

function normalizeColor(value: string): string | null {
  const color = value.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(color))
    return `#${color
      .slice(1)
      .split("")
      .map((digit) => digit + digit)
      .join("")}`;
  if (HEX6.test(color)) return color;
  const rgb = color.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*[\d.]+\s*)?\)$/);
  if (rgb) {
    const parts = rgb.slice(1).map(Number);
    if (parts.every((part) => part <= 255)) return `#${parts.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
  }
  return null;
}

function attribute(attributes: string, name: string): string | null {
  const match = attributes.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`, "i"));
  return match ? (match[1] ?? match[2] ?? match[3] ?? "") : null;
}

function colours(style: string | null, fontColour: string | null) {
  let color: string | null = fontColour ? normalizeColor(fontColour) : null;
  let background: string | null = null;
  for (const declaration of (style ?? "").split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 0) continue;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = normalizeColor(declaration.slice(separator + 1));
    if (!value) continue;
    if (property === "color") color = value;
    if (property === "background-color" || property === "background") background = value;
  }
  return { color, background };
}

const CLOSE: Record<string, string> = {
  b: "</b>",
  strong: "</b>",
  i: "</i>",
  em: "</i>",
  u: "</u>",
  span: "</span>",
  font: "</span>",
  div: "</div>",
  p: "</div>",
};

export function sanitizeRichText(input: string): string {
  const out: string[] = [];
  const open: { name: string; closing: string | null }[] = [];

  const text = (chunk: string) => out.push(chunk.replace(/</g, "&lt;").replace(/>/g, "&gt;"));
  const closeTo = (name: string) => {
    const index = open.map((entry) => entry.name).lastIndexOf(name);
    if (index < 0) return;
    while (open.length > index) {
      const entry = open.pop();
      if (entry?.closing) out.push(entry.closing);
    }
  };

  let last = 0;
  TAG.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TAG.exec(input))) {
    text(input.slice(last, match.index));
    last = TAG.lastIndex;
    const [, closingSlash, rawName, attributes] = match;
    const name = rawName.toLowerCase();
    if (!ALLOWED.has(name)) continue;
    if (closingSlash) {
      closeTo(name);
      continue;
    }
    if (name === "br") {
      out.push("<br>");
      continue;
    }
    if (name === "span" || name === "font") {
      const { color, background } = colours(attribute(attributes, "style"), name === "font" ? attribute(attributes, "color") : null);
      const css = [color ? `color:${color}` : "", background ? `background-color:${background}` : ""].filter(Boolean).join(";");
      open.push({ name, closing: css ? "</span>" : null });
      if (css) out.push(`<span style="${css}">`);
      continue;
    }

    const tag = name === "strong" ? "b" : name === "em" ? "i" : name === "p" ? "div" : name;
    const { color, background } = colours(attribute(attributes, "style"), null);
    const css = [color ? `color:${color}` : "", background ? `background-color:${background}` : ""].filter(Boolean).join(";");
    open.push({ name, closing: CLOSE[name] });
    out.push(css ? `<${tag} style="${css}">` : `<${tag}>`);
  }
  text(input.slice(last));
  while (open.length) {
    const entry = open.pop();
    if (entry?.closing) out.push(entry.closing);
  }
  const html = out.join("");
  return plainTextOf(html).trim() === "" && !/<br>/.test(html) ? "" : html;
}

export function plainTextOf(html: string): string {
  return html
    .replace(/<br>/g, "\n")
    .replace(/<\/div>\s*<div>/g, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function richTextForStorage(value: unknown): string {
  if (typeof value !== "string") throw Error("Canvas text must be a string");

  if (value.length > 20_000) throw Error("Canvas text is too long");
  const html = sanitizeRichText(value);
  if (plainTextOf(html).length > MAX_TEXT) throw Error(`Canvas text must be at most ${MAX_TEXT} characters`);
  return html;
}
