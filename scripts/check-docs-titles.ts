// Fails if any built docs page has an empty <title>, an og:title that differs from it,
// or the same title as another page.
// Usage (after the docs build): bun scripts/check-docs-titles.ts [dist dir]
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

const dist = process.argv[2] ?? join(import.meta.dir, "../apps/docs/dist");

function* htmlFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* htmlFiles(path);
    else if (name.endsWith(".html")) yield path;
  }
}

const bad: string[] = [];
const seen = new Map<string, string>();
let pages = 0;
for (const file of htmlFiles(dist)) {
  pages++;
  const html = readFileSync(file, "utf8");
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1]?.trim() ?? "";
  const ogTag = /<meta\b[^>]*\bproperty="og:title"[^>]*>/.exec(html)?.[0] ?? "";
  const ogTitle = /\bcontent="([^"]*)"/.exec(ogTag)?.[1]?.trim() ?? "";
  const page = relative(dist, file);
  if (!title || title !== ogTitle) bad.push(`${page}: title="${title}" og:title="${ogTitle}"`);
  else if (seen.has(title)) bad.push(`${page}: same title as ${seen.get(title)}: "${title}"`);
  else seen.set(title, page);
}
if (pages === 0) throw new Error(`no HTML pages in ${dist}`);
if (bad.length > 0) {
  console.error(
    `${bad.length} of ${pages} pages with a missing, mismatched or repeated title:\n  ${bad.join("\n  ")}`,
  );
  process.exit(1);
}
console.log(`all ${pages} pages have their own <title>, equal to og:title`);
