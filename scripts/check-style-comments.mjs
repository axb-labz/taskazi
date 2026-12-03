import fs from "node:fs";
import path from "node:path";

const roots = ["apps", "packages", "e2e", "scripts"];
const baseline = JSON.parse(fs.readFileSync(".comment-baseline.json", "utf8")).comments;
const allowed = new Map();
for (const entry of baseline) {
  const key = `${entry.file}\0${entry.text}`;
  allowed.set(key, (allowed.get(key) ?? 0) + 1);
}
const files = [];
const walk = (directory) => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(css|scss)$/.test(file) || file.endsWith(".svelte")) files.push(file);
  }
};
for (const root of roots) walk(root);

const violations = [];
const report = (file, source, index, text) => {
  const value = text.trim().replace(/^<!--|-->$/g, "").replace(/^\/\*|\*\/$/g, "").trim();
  const key = `${file}\0${value}`;
  const remaining = allowed.get(key) ?? 0;
  if (remaining === 0) violations.push(`${file}:${source.slice(0, index).split("\n").length}`);
  else allowed.set(key, remaining - 1);
};
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  for (const match of text.matchAll(/\/\*[\s\S]*?\*\//g)) report(file, text, match.index, match[0]);
  for (const match of text.matchAll(/<!--[\s\S]*?-->/g)) report(file, text, match.index, match[0]);
  if (file.endsWith(".svelte")) {
    for (const match of text.matchAll(/(^|[\t ])\/\/(?!\/)[^\n]*/gm)) report(file, text, match.index + match[1].length, match[0].trim());
  }
}

if (violations.length) {
  console.error(`Comments are not allowed in styles or Svelte markup:\n${violations.join("\n")}`);
  process.exitCode = 1;
}
