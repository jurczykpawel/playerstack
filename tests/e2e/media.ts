import type { Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const mp4 = readFileSync(resolve("apps/docs/public/demo.mp4"));

/** Answers a media request with the repository demo video, byte ranges included. */
export function fulfillMp4(route: Route) {
  const match = route
    .request()
    .headers()
    ["range"]?.match(/^bytes=(\d+)-(\d*)$/);
  const start = match ? Number(match[1]) : 0;
  const end = match?.[2] ? Math.min(Number(match[2]), mp4.length - 1) : mp4.length - 1;
  return route.fulfill({
    status: match ? 206 : 200,
    body: mp4.subarray(start, end + 1),
    contentType: "video/mp4",
    headers: {
      "Accept-Ranges": "bytes",
      ...(match ? { "Content-Range": `bytes ${start}-${end}/${mp4.length}` } : {}),
    },
  });
}
