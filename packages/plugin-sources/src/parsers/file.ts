import { parseHttpUrl } from "./http-url";

export type FileType = "mp4" | "hls" | "webm" | "dash";

export interface FileSource {
  type: FileType;
}

const EXT_MAP: Record<string, FileType> = {
  mp4: "mp4",
  m3u8: "hls",
  webm: "webm",
  mpd: "dash",
};

export function parseFile(input: string): FileSource | null {
  if (!input) return null;

  const url = parseHttpUrl(input);
  if (!url) return null;

  const dot = url.pathname.lastIndexOf(".");
  if (dot < 0) return null;

  const ext = url.pathname.slice(dot + 1).toLowerCase();
  const type = EXT_MAP[ext];
  if (!type) return null;

  return { type };
}
