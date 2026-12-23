import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

it("ships hardened separately and keeps the open email configuration within its measured budget", () => {
  execFileSync("bun", ["build.ts"], { cwd: import.meta.dirname, stdio: "pipe" });
  const dist = join(import.meta.dirname, "dist");
  const hardened = "playerstack-email-gate-hardened.js";
  expect(existsSync(join(dist, hardened))).toBe(true);
  const sources = (file: string) =>
    JSON.parse(readFileSync(join(dist, `${file}.map`), "utf8")).sources as string[];
  expect(
    sources("playerstack-plugin-email-gate.js").some((source) => source.includes("altcha-lib")),
  ).toBe(false);
  expect(sources(hardened).some((source) => source.includes("altcha-lib"))).toBe(true);
  const files = [
    "playerstack.min.js",
    "playerstack-plugin-controls-policy.js",
    "playerstack-plugin-cta-end.js",
    "playerstack-plugin-branded-thumb.js",
    "playerstack-plugin-email-gate.js",
  ];
  const sizes: number[] = JSON.parse(
    execFileSync(
      "bun",
      [
        "-e",
        `import {gzipSync} from "node:zlib"; import {readFileSync} from "node:fs"; console.log(JSON.stringify(${JSON.stringify(files.map((file) => join(dist, file)))}.map((file) => gzipSync(readFileSync(file), {level: 9}).length)));`,
      ],
      { encoding: "utf8" },
    ),
  );
  // 2026-11-26, media-chrome 4.19.5: 51,872 B with email-gate, 48,088 B without it
  // (Bun 1.4.5, each file compressed separately, gzip level 9). See AGENTS.md rule 4.
  // 2026-11-27, config.hls (+16 B, same method): 51,887 B / 48,103 B; the second limit is
  // rounded up to the next 100 B.
  // 2026-11-27, lazy switch for the cta-end modes behind at/atPercent/frequency (+131 B:
  // cta-end +144, main -3, email-gate -10; Bun 1.4.5, same method): 52,026 B / 48,252 B,
  // limits rounded up to the next 100 B.
  // 2026-11-28, config.hls limited to number/boolean options (+42 B in playerstack.min.js,
  // Bun 1.4.5, same method): 52,067 B / 48,293 B, limits unchanged.
  // 2026-11-28, native HLS on Apple WebKit without hls.js (+71 B in playerstack.min.js,
  // Bun 1.4.5, same method; saves 166,349 B gzip per Safari/iOS HLS page): 52,138 B /
  // 48,364 B, limits rounded up to the next 100 B.
  // 2026-11-28, canonical Wistia URLs (#36, +36 B in playerstack.min.js): 52,174 B / 48,400 B.
  // 2026-11-28, data-provider-base for renamed/inlined copies (+40 B in playerstack.min.js,
  // Bun 1.4.5, same method): 52,214 B / 48,440 B, limits rounded up to the next 100 B.
  // 2026-11-28, click-to-load builds the thumbnail before the provider loads (+66 B in
  // playerstack.min.js, Bun 1.4.5, same method): 52,280 B / 48,506 B, second limit rounded up
  // to the next 100 B.
  // 2026-11-28, overlay HTML drops data-* and playerstack* classes (cta-end unchanged at 2,915 B,
  // +1 B main from the chunk hash; Bun 1.4.5, same method): 52,283 B / 48,510 B, limits unchanged.
  // 2026-11-28, click-to-load waits for a click when branded-thumb cannot load, a src change before
  // the click rebuilds the player, data-provider-base only from the executing script (+132 B in
  // playerstack.min.js, Bun 1.4.5, same method): 52,388 B / 48,615 B, limits rounded up to 100 B.
  // 2026-11-28, emailGate.locale (+14 B in playerstack-plugin-email-gate.js; validation ships in the
  // optional-fields chunk): 52,402 B / 48,615 B, first limit rounded up to the next 100 B.
  // 2026-11-28, a failing plugin init no longer stops later plugins, a rejected source is cleared
  // (+59 B in playerstack.min.js, Bun 1.4.5, same method): 52,461 B / 48,674 B, limits unchanged.
  // 2026-11-28, provider element chosen from the parsed URL host (+19 B in playerstack.min.js,
  // Bun 1.4.5, same method): 52,480 B / 48,693 B, limits unchanged.
  // 2026-11-28, email-gate endpoints https-only (http on loopback) (+29 B in
  // playerstack-plugin-email-gate.js; main -2 B from chunk hashes; Bun 1.4.5, same method):
  // 52,507 B / 48,691 B, first limit rounded up to the next 100 B (core +59, sources +19,
  // email-gate +29 since 52,402 B).
  // 2026-11-28, overlay fixes and control labels (+312 B on 52,508 B, same method):
  // 52,820 B / 48,898 B, limits rounded up to the next 100 B. Cost with email-gate, each
  // measured by removing that part alone (the parts share gzip matches, so they do not add up):
  // accent text contrast 111 B, plain-text control labels 68 B, visible success status 59 B,
  // one end overlay at a time 20 B, 44 px targets 22 B, dismiss button style 22 B.
  // 2026-11-28, native video fullscreen without element fullscreen (+158 B in playerstack.min.js,
  // Bun 1.4.5, same method): 52,978 B / 49,056 B, limits rounded up to the next 100 B.
  // 2026-11-28, the in-player preview <video> is muted before it connects (#43, +10 B in
  // playerstack.min.js, Bun 1.4.5, same method): 52,988 B / 49,066 B, limits unchanged.
  // 2026-12-23, relative src and poster addresses (#75, +168 B in playerstack.min.js, same method):
  // 53,155 B / 49,234 B, limits rounded up to the next 100 B.
  expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(53200);
  expect(sizes.slice(0, -1).reduce((sum, size) => sum + size, 0)).toBeLessThanOrEqual(49300);
  // The card modes behind ctaEnd.at/atPercent/frequency ship separately.
  const timed = "playerstack-cta-end-timed.js";
  expect(sources(timed).some((source) => source.endsWith("timed.ts"))).toBe(true);
  expect(
    sources("playerstack-plugin-cta-end.js").some((source) => source.endsWith("src/timed.ts")),
  ).toBe(false);
  expect(readFileSync(join(dist, "playerstack-plugin-cta-end.js"), "utf8")).toMatch(
    /playerstack-cta-end-timed\.js\?v=[a-f0-9]{8}/,
  );
  const fields = "playerstack-email-gate-fields.js";
  expect(sources(fields).some((source) => source.includes("altcha-lib"))).toBe(false);
  expect(
    sources("playerstack-plugin-email-gate.js").some((source) =>
      source.endsWith("optional-fields.ts"),
    ),
  ).toBe(false);
  const plugin = readFileSync(join(dist, "playerstack-plugin-email-gate.js"), "utf8");
  expect(plugin).toMatch(/playerstack-email-gate-hardened\.js\?v=[a-f0-9]{8}/);
  expect(
    readFileSync(join(import.meta.dirname, "../../scripts/copy-standalone.sh"), "utf8"),
  ).toContain(hardened);
}, 30000);
