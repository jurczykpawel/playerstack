import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const HOST = "https://playerstack.techskills.academy";

function filesIn(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (["node_modules", "dist"].includes(entry.name)) return [];
    return entry.isDirectory() ? filesIn(path) : [relative(ROOT, join(ROOT, path))];
  });
}

const read = (file: string) => readFileSync(join(ROOT, file), "utf8");
const samples = [...filesIn("examples"), ...filesIn("apps/playground")];
const mediaUrls = samples.flatMap((file) =>
  [...read(file).matchAll(/https?:\/\/[^\s"'`)]*(?:trailer|demo[\w-]*)\.(?:mp4|webp|png)/g)].map(
    (match) => ({ file, url: match[0] }),
  ),
);

describe("sample video in examples and the local playground", () => {
  it("uses only the copy hosted with the docs", () => {
    expect(mediaUrls.length).toBeGreaterThan(5);
    const allowed = [`${HOST}/demo.mp4`, `${HOST}/demo-poster.webp`];
    expect(mediaUrls.filter(({ url }) => !allowed.includes(url))).toEqual([]);
  });

  it("credits the video wherever a page shows it (CC BY 3.0)", () => {
    const pages = samples.filter(
      (file) => /\.(html|vue)$/.test(file) && /demo\.mp4/.test(read(file)),
    );
    expect(pages.length).toBeGreaterThan(4);
    expect(pages.filter((file) => !/Blender\s+Foundation[^]*CC BY 3\.0/.test(read(file)))).toEqual(
      [],
    );
  });

  it("keeps the custom plugin example's chapters inside the 12 s clip", () => {
    const times = [
      ...read("examples/05-custom-plugin/index.html").matchAll(/"time":\s*(\d+)/g),
    ].map((match) => Number(match[1]));
    expect(times.length).toBeGreaterThan(1);
    expect(Math.max(...times)).toBeLessThan(12);
  });
});
