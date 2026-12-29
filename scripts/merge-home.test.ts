import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { addToSitemap, mergeHome, SITE_URL } from "./merge-home";

const sitemap = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml"><url><loc>${SITE_URL}/docs/</loc></url></urlset>`;
const HOME = { "index.html": "home", "pl.html": "dom", "_home/a.js": "a" };

async function tree(files: Record<string, string>) {
  const dir = await mkdtemp(join(tmpdir(), "ps-merge-"));
  for (const [name, body] of Object.entries(files)) {
    await mkdir(dirname(join(dir, name)), { recursive: true });
    await writeFile(join(dir, name), body);
  }
  return dir;
}

async function archive(files: Record<string, string>) {
  const out = join(await tree({}), "home.tgz");
  execFileSync("tar", ["-czf", out, "-C", await tree(files), "."], {
    env: { ...process.env, COPYFILE_DISABLE: "1" },
  });
  return out;
}

const docsBuild = (files: Record<string, string> = {}) =>
  tree({ "docs/index.html": "docs", "sitemap-0.xml": sitemap, ...files });
const read = (dir: string, file: string) => readFile(join(dir, file), "utf8");

describe("addToSitemap", () => {
  it("lists every home page with its language alternates, once", () => {
    const out = addToSitemap(addToSitemap(sitemap));
    expect(out).toContain(`hreflang="pl" href="${SITE_URL}/pl"`);
    expect(out).toContain(`<loc>${SITE_URL}/docs/</loc>`);
    expect(out.match(new RegExp(`<loc>${SITE_URL}/pl</loc>`, "g"))).toHaveLength(1);
  });
});

describe("mergeHome", () => {
  it("adds the home files to the documentation build and updates the sitemap", async () => {
    const docs = await docsBuild();
    const list = await mergeHome(await archive(HOME), docs);
    expect(list.sort()).toEqual(["_home/a.js", "index.html", "pl.html"]);
    expect(await read(docs, "index.html")).toBe("home");
    expect(await read(docs, "docs/index.html")).toBe("docs");
    expect(await read(docs, "_home/a.js")).toBe("a");
    expect(await read(docs, "sitemap-0.xml")).toContain(`${SITE_URL}/pl`);
  });

  it("refuses an archive with a file the home page does not own", async () => {
    const docs = await docsBuild();
    const file = await archive({ ...HOME, "docs/index.html": "other" });
    await expect(mergeHome(file, docs)).rejects.toThrow("docs/index.html");
    expect(await read(docs, "docs/index.html")).toBe("docs");
    await expect(read(docs, "index.html")).rejects.toThrow();
  });

  it.each(["index.html", "pl.html"])("refuses an archive without %s", async (missing) => {
    const files: Record<string, string> = { ...HOME };
    delete files[missing];
    await expect(mergeHome(await archive(files), await docsBuild())).rejects.toThrow(missing);
  });

  it("refuses something that is not a gzip archive", async () => {
    const file = join(await tree({ "home.tgz": "<!doctype html>" }), "home.tgz");
    await expect(mergeHome(file, await docsBuild())).rejects.toThrow("not a gzip archive");
  });

  it("fails on a missing file and on an address that does not answer with one", async () => {
    await expect(mergeHome("/no/home.tgz", await docsBuild())).rejects.toThrow("/no/home.tgz");
    const server = createServer((_, res) => res.writeHead(404).end("no")).listen(0, "127.0.0.1");
    await once(server, "listening");
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/home.tgz`;
    try {
      await expect(mergeHome(url, await docsBuild())).rejects.toThrow("404");
    } finally {
      server.close();
    }
  });

  it("can be repeated after a new home build", async () => {
    const docs = await docsBuild();
    await mergeHome(await archive(HOME), docs);
    await mergeHome(await archive({ ...HOME, "index.html": "two" }), docs);
    expect(await read(docs, "index.html")).toBe("two");
  });

  it("fails clearly when the documentation was not built first", async () => {
    await expect(mergeHome(await archive(HOME), await tree({}))).rejects.toThrow(
      "build the documentation first",
    );
  });

  it("keeps the documentation's headers and puts the home rules after them", async () => {
    const base = "# docs\n/*\n  X-Frame-Options: SAMEORIGIN\n\n/v/*\n  Cache-Control: a\n";
    const file = await archive({
      ...HOME,
      _headers: "/*\n  X-Robots-Tag: noindex\n\n/pl\n  X-A: b\n",
    });
    const docs = await docsBuild({ _headers: base });
    await mergeHome(file, docs, base);
    await mergeHome(file, docs, base);
    expect(await read(docs, "_headers")).toBe(
      "# docs\n/*\n  X-Robots-Tag: noindex\n  X-Frame-Options: SAMEORIGIN\n\n/v/*\n  Cache-Control: a\n\n/pl\n  X-A: b\n",
    );
  });
});
