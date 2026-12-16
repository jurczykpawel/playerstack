// site-consent 0.3.1 sha256:c60ec7b9f1f85558. Generated copy: change packages/site-consent in the trackstack repo and run npm run vendor.
// Build-time Content-Security-Policy parts of a page with consent and analytics. Imported by the site's astro.config, so this file
// and what it imports stay plain TypeScript that Node can load.
// A GTM "Custom HTML" tag (the Meta Pixel in our containers) is run by gtm.js as an inline <script>. Its code is public, so the
// build reads it from the container and lists exactly that code by hash in script-src: no 'unsafe-inline' for the page. The hashes
// of the last successful read are kept in a file of the page's repository, used when the container cannot be read.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { resolveSite, type SiteConsentConfig } from './config.ts';

const sha = (code: string) => `'sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}'`;
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;

/** Hashes of the inline scripts of a built HTML page (without external scripts and JSON data blocks). */
export function inlineScriptHashes(html: string): string[] {
  const out = new Set<string>();
  for (const [, attributes, code] of html.matchAll(SCRIPT)) {
    if (/\bsrc=/i.test(attributes!) || /type=["']application\/(ld\+)?json["']/i.test(attributes!)) continue;
    if (code!.trim()) out.add(sha(code!));
  }
  return [...out].sort();
}

/**
 * A tag with a GTM variable is served as ["template", text, ["escape", ["macro", n], 8, 16], …]. gtm.js runs it with the variable
 * written as google_tag_manager["rm"]["<container number>"](k), where k is a counter of the page run (7 measured). The code is fixed
 * except for k, so the first RUN_TIME_NUMBERS values are listed: that exact code only. Cloudflare Pages drops header lines longer
 * than 2000 characters; check the length of the finished policy.
 */
const RUN_TIME_NUMBERS = 12;

function templatedHtml(gtmJs: string): string[] {
  const container = gtmJs.match(/"6":"(\d{6,})"/)?.[1];
  if (!container) return [];
  const out: string[] = [];
  for (const m of gtmJs.matchAll(/"vtp_html":\["template",((?:"(?:[^"\\]|\\.)*"|\["escape",\["macro",\d+\],8,16\]|,)+)\]/g)) {
    const parts = JSON.parse(`[${m[1]}]`) as (string | unknown[])[];
    const variables = parts.some(part => typeof part !== 'string');
    // with more than one variable the numbers are consecutive
    for (let first = 1; first <= (variables ? RUN_TIME_NUMBERS : 1); first++) {
      let k = first;
      out.push(parts.map(part => (typeof part === 'string' ? part : `google_tag_manager["rm"]["${container}"](${k++})`)).join(''));
    }
  }
  return out;
}

/** Hashes of the inline scripts that the Custom HTML tags of a container (the text of its gtm.js) run. */
export function gtmInlineHashes(gtmJs: string): string[] {
  const plain: string[] = [];
  for (const m of gtmJs.matchAll(/"vtp_html":("(?:[^"\\]|\\.)*")/g)) {
    try { plain.push(JSON.parse(m[1]!) as string); } catch { /* not a JSON string: no script to list */ }
  }
  const out = new Set<string>();
  for (const html of [...plain, ...templatedHtml(gtmJs)]) {
    for (const [, attributes, code] of html.matchAll(SCRIPT)) {
      if (/\bsrc=/i.test(attributes!) || !code!.trim()) continue;
      if (/\btype=["']?(?!text\/(?:gtmscript|javascript)\b)[^"'\s>]+/i.test(attributes!)) continue;
      out.add(sha(code!));
    }
  }
  return [...out].sort();
}

/** Google answers 200 with a container without tags for an id it does not know, so the status alone proves nothing. */
const isContainer = (js: string, gtmId: string) => js.includes('"resource"') && js.includes(`"10":"${gtmId}"`) && !/"tags":\s*\[\s*\]/.test(js);

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
async function readContainer(gtmId: string, fetchImpl: Fetch, attempts: number): Promise<{ hashes: string[] } | { reason: string }> {
  let reason = '';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetchImpl(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(gtmId)}`, { signal: AbortSignal.timeout(15000) });
      const body = await res.text();
      if (res.ok && isContainer(body, gtmId)) return { hashes: gtmInlineHashes(body) };
      reason = res.ok ? 'the answer is not this container with tags' : `HTTP ${res.status}`;
    } catch (error) { reason = (error as Error).message; }
  }
  return { reason };
}

interface Snapshot { gtmId: string; readAt: string; hashes: string[] }
const HASH = /^'sha256-[A-Za-z0-9+/]{43}='$/;
function readSnapshot(file: string, gtmId: string, warn: (message: string) => void): Snapshot | undefined {
  if (!existsSync(file)) return undefined;
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Snapshot;
    if (saved.gtmId === gtmId && Array.isArray(saved.hashes) && saved.hashes.every(h => HASH.test(h))) return saved;
  } catch { /* reported below */ }
  warn(`${file} ignored: it does not hold saved hashes of ${gtmId}`);
  return undefined;
}

export interface GtmHashes {
  hashes: string[];
  /** `container` = read now; `snapshot` = the saved file; `none` = neither. */
  source: 'container' | 'snapshot' | 'none';
  /** The container differs from the saved file (which now holds the new hashes). */
  changed: boolean;
}
export interface GtmHashOptions {
  gtmId: string;
  /** File kept in the page's repository, e.g. `gtm-hashes.json` next to astro.config.mjs. */
  snapshotFile: string;
  warn?: (message: string) => void;
  fetchImpl?: Fetch;
  attempts?: number;
}

/** Hashes for this build. An unreadable container never fails the build; it is reported through `warn`. */
export async function resolveGtmHashes({ gtmId, snapshotFile, warn = console.warn, fetchImpl = fetch, attempts = 3 }: GtmHashOptions): Promise<GtmHashes> {
  const saved = readSnapshot(snapshotFile, gtmId, warn);
  const read = await readContainer(gtmId, fetchImpl, attempts);
  if ('reason' in read) {
    const problem = `could not read the GTM container ${gtmId} (${read.reason})`;
    if (saved) {
      warn(`${problem}; this build uses the hashes saved in ${snapshotFile} on ${saved.readAt}. A tag edited in GTM since then is blocked by the CSP until a build reads the container.`);
      return { hashes: saved.hashes, source: 'snapshot', changed: false };
    }
    warn(`${problem} and nothing is saved in ${snapshotFile}: Custom HTML tags (the Meta Pixel) are blocked by the CSP until a build reads the container.`);
    return { hashes: [], source: 'none', changed: false };
  }
  const { hashes } = read;
  const added = hashes.filter(h => !saved?.hashes.includes(h)).length;
  const removed = saved?.hashes.filter(h => !hashes.includes(h)).length ?? 0;
  const changed = !saved || added + removed > 0;
  if (changed) {
    mkdirSync(dirname(snapshotFile), { recursive: true });
    writeFileSync(snapshotFile, `${JSON.stringify({ gtmId, readAt: new Date().toISOString().slice(0, 10), hashes } satisfies Snapshot, null, 2)}\n`);
    warn(saved
      ? `GTM container ${gtmId}: inline tags changed since ${saved.readAt} (+${added} new, -${removed} gone). This build uses the new hashes; commit ${snapshotFile}.`
      : `GTM container ${gtmId}: ${hashes.length} inline script hashes saved to ${snapshotFile}; commit this file.`);
  }
  return { hashes, source: 'container', changed };
}

export type CspSources = Record<'script-src' | 'connect-src' | 'img-src' | 'frame-src', string[]>;

/** Hosts the page's analytics needs, to be merged into its own policy (hashes come from the functions above). */
export function consentCspSources(site: SiteConsentConfig): CspSources {
  const { gtmPath, tools, sgtmOrigins, umami } = resolveSite(site);
  const out: CspSources = { 'script-src': [], 'connect-src': [], 'img-src': [], 'frame-src': [] };
  const add = (source: string, ...directives: (keyof CspSources)[]) => directives.forEach(d => out[d].push(source));
  // The gateway path is on the page's host: the container comes from it, and loads and sends under it.
  if (gtmPath) add("'self'", 'script-src', 'connect-src');
  if (tools.length) {
    add('https://www.googletagmanager.com', 'script-src', 'connect-src', 'img-src');
    for (const origin of sgtmOrigins) add(origin, 'connect-src', 'img-src', 'frame-src');
  }
  if (tools.includes('ga4') && !sgtmOrigins.length) {
    add('https://*.google-analytics.com', 'connect-src', 'img-src');
    add('https://*.analytics.google.com', 'connect-src');
  }
  if (tools.includes('meta-pixel')) {
    add('https://connect.facebook.net', 'script-src');
    // clientParamBuilder (better fbc/fbp for the Conversions API) is loaded after marketing consent from Meta's own bucket; it sends nothing itself
    add('https://capi-automation.s3.us-east-2.amazonaws.com', 'script-src');
    add('https://www.facebook.com', 'connect-src', 'img-src');
  }
  if (umami) add(new URL(umami.src).origin, 'script-src', 'connect-src');
  return out;
}
