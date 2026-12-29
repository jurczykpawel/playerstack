// The home page (`/` and `/pl`) is built separately and published as one archive. This puts it into the
// build of the documentation (apps/docs/dist), which CI deploys. The home page owns only the paths listed
// here; documentation, playground, player scripts and media stay as built.
//   bun scripts/merge-home.ts                 downloads the published archive
//   bun scripts/merge-home.ts <file or url>   uses another one
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";

const HOME_ARCHIVE_URL = "https://playerstack-home.pages.dev/home.tgz";
export const SITE_URL = "https://playerstack.techskills.academy";
const PAGES = [
  { lang: "en", path: "/" },
  { lang: "pl", path: "/pl" },
];
// Without these a deploy would answer 404 on the home page.
const REQUIRED = ["index.html", "pl.html"];
const OWNED =
  /^(_home\/.+|_headers|(?:index|404|[a-z]{2})\.html|(?:[a-z]{2}\/)?(?:404\.html|og\.png|kino-poster\.webp)|llms\.txt|robots\.txt|favicon\.svg)$/;

export function addToSitemap(xml: string): string {
  const alternates = PAGES.map(
    (p) => `<xhtml:link rel="alternate" hreflang="${p.lang}" href="${SITE_URL}${p.path}"/>`,
  ).join("");
  const entries = PAGES.filter((p) => !xml.includes(`<loc>${SITE_URL}${p.path}</loc>`))
    .map((p) => `<url><loc>${SITE_URL}${p.path}</loc>${alternates}</url>`)
    .join("");
  return xml.replace(/(<urlset[^>]*>)/, `$1${entries}`);
}

/** The documentation's `_headers` cover the whole site; the home rules follow them (`!` only works after a rule). */
function mergeHeaders(docs: string, home: string): string {
  const [all, rest] = [[] as string[], [] as string[]];
  for (const block of home.trim().split("\n\n"))
    if (block.startsWith("/*\n")) all.push(block.slice(3));
    else rest.push(block);
  const merged = docs.replace(/^\/\*\n/m, ["/*", ...all, ""].join("\n"));
  return [merged.trimEnd(), ...rest].join("\n\n") + "\n";
}

async function read(source: string): Promise<Buffer> {
  if (!/^https?:\/\//.test(source)) return readFile(source);
  const response = await fetch(source, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${source} answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** Unpacks the archive into `dir` and returns its files, all of them checked. */
async function unpack(source: string, dir: string): Promise<string[]> {
  const bytes = await read(source);
  // A host can answer a missing file with an HTML page and status 200.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) throw new Error(`${source} is not a gzip archive`);
  execFileSync("tar", ["-xzf", "-", "-C", dir], { input: bytes });
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  const list = entries
    .filter((e) => !e.isDirectory())
    .map((e) => ({ file: relative(dir, join(e.parentPath, e.name)).split(sep).join("/"), e }));
  const foreign = list.filter(({ file, e }) => !e.isFile() || !OWNED.test(file));
  if (foreign.length)
    throw new Error(`not a file of the home page: ${foreign.map((f) => f.file).join(", ")}`);
  const files = list.map((f) => f.file);
  const missing = REQUIRED.filter((file) => !files.includes(file));
  if (missing.length) throw new Error(`${source} has no ${missing.join(", ")}`);
  return files;
}

/** `headers`: the documentation's own `_headers`, as in its sources: the built copy may already be merged. */
export async function mergeHome(source: string, docs: string, headers?: string): Promise<string[]> {
  const sitemap = join(docs, "sitemap-0.xml");
  if (!(await stat(sitemap).catch(() => undefined)))
    throw new Error(`no ${sitemap}: build the documentation first (bun run --cwd apps/docs build)`);
  const home = await mkdtemp(join(tmpdir(), "playerstack-home-"));
  try {
    const list = await unpack(source, home);
    for (const file of list) {
      const [from, to] = [join(home, file), join(docs, file)];
      await mkdir(dirname(to), { recursive: true });
      if (file === "_headers" && headers)
        await writeFile(to, mergeHeaders(headers, await readFile(from, "utf8")));
      else await copyFile(from, to);
    }
    await writeFile(sitemap, addToSitemap(await readFile(sitemap, "utf8")));
    return list;
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const docs = join(import.meta.dirname, "../apps/docs");
  const list = await mergeHome(
    process.argv[2] || HOME_ARCHIVE_URL,
    join(docs, "dist"),
    await readFile(join(docs, "public/_headers"), "utf8"),
  );
  console.log(`merged ${list.length} home page files into apps/docs/dist`);
}
