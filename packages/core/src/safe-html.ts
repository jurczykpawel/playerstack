/**
 * Whitelist HTML sanitizer + URL helpers used by plugins that render
 * config-driven strings (HTML snippets, CTA URLs). Config values may come
 * from a shortcode, a CMS field, or an API response, so plugins route them
 * through the helpers below before writing into the DOM.
 */

const ALLOWED_TAGS = new Set([
  "A",
  "B",
  "BR",
  "CODE",
  "EM",
  "H3",
  "H4",
  "H5",
  "H6",
  "I",
  "LI",
  "OL",
  "P",
  "SMALL",
  "SPAN",
  "STRONG",
  "SUB",
  "SUP",
  "U",
  "UL",
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  A: new Set(["href"]),
};

/**
 * Tags whose entire subtree (including text content) is dropped. For
 * disallowed tags that aren't on this list we keep the text — useful for
 * accidental `<div>` wrappers around legit marketing copy.
 */
const DROP_SUBTREE = new Set(["SCRIPT", "STYLE", "IFRAME", "NOSCRIPT", "OBJECT", "EMBED"]);

/**
 * `data-*` is not kept: frameworks on the host page act on such attributes
 * (for example `data-method` turns a link into a form submission).
 */
function isAttrAllowedForTag(tag: string, name: string): boolean {
  const lower = name.toLowerCase();
  if (lower === "class" || lower === "role" || lower.startsWith("aria-")) return true;
  return ALLOWED_ATTRS[tag]?.has(lower) ?? false;
}

/** Return true for absolute URLs whose protocol is `http:` or `https:`. */
export function isSafeHttpUrl(url: string | undefined | null): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const MEDIA_FILE = /\.(mp4|m3u8|webm|mpd)$/i;
export const IMAGE_FILE = /\.(avif|gif|jpe?g|png|svg|webp)$/i;

/**
 * A relative file address (`film.mp4`, `/v.m3u8`, `//host/v.webm`) as an
 * absolute http(s) URL, resolved like any link on the page (`<base>` included).
 * Everything else is returned as written, for the caller to accept or reject.
 */
export function resolveRelativeUrl<T extends string | undefined>(input: T, file = MEDIA_FILE) {
  try {
    new URL(input!);
  } catch {
    try {
      const url = new URL(input!, document.baseURI);
      if (/^https?:$/.test(url.protocol) && file.test(url.pathname)) return url.href;
    } catch {
      // No page address to resolve against.
    }
  }
  return input;
}

/**
 * Render an HTML fragment through a tag + attribute whitelist. Anchors get
 * `rel="noopener noreferrer"` and `target="_blank"` applied. Returns the
 * resulting HTML string (may be empty).
 */
export function sanitizeHtml(input: string | undefined | null): string {
  if (!input) return "";
  if (typeof document === "undefined") return "";
  const template = document.createElement("template");
  template.innerHTML = String(input);
  sanitizeNode(template.content);
  return template.innerHTML;
}

function sanitizeNode(node: Node): void {
  const children = Array.from(node.childNodes);
  for (const child of children) {
    if (child.nodeType === Node.COMMENT_NODE) {
      child.parentNode?.removeChild(child);
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const el = child as Element;
    const tag = el.tagName.toUpperCase();

    if (!ALLOWED_TAGS.has(tag)) {
      if (DROP_SUBTREE.has(tag)) {
        el.parentNode?.removeChild(el);
      } else {
        const text = el.ownerDocument!.createTextNode(el.textContent ?? "");
        el.parentNode?.replaceChild(text, el);
      }
      continue;
    }

    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (!isAttrAllowedForTag(tag, name)) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (tag === "A" && name === "href" && !isSafeHttpUrl(attr.value)) {
        el.removeAttribute("href");
      }
    }

    // PlayerStack's own class names would pick up its layout rules.
    for (const name of [...el.classList]) if (/^playerstack/i.test(name)) el.classList.remove(name);

    if (tag === "A" && el.hasAttribute("href")) {
      el.setAttribute("rel", "noopener noreferrer");
      el.setAttribute("target", "_blank");
    }

    sanitizeNode(el);
  }
}

/**
 * Build a CTA URL by appending an optional UTM query suffix. Returns `null`
 * if `base` is not an `http(s)` URL, or if appending UTM yields a string
 * that no longer parses as `http(s)`.
 */
export function buildSafeCtaUrl(base: string | undefined | null, utm?: string): string | null {
  if (!isSafeHttpUrl(base)) return null;
  if (!utm) return base;
  const sep = base.includes("?") ? "&" : "?";
  const composed = `${base}${sep}${utm}`;
  return isSafeHttpUrl(composed) ? composed : null;
}

// Video ids that live in the query (YouTube `v`, Twitch player `video`/`channel`).
const ID_PARAMS = /^(?:v|video|channel)$/;

/**
 * `src` without its fragment and without query parameters other than video
 * ids, so signed-URL tokens (`token`, `Signature`, `X-Amz-*`, Vimeo `h`) do not
 * reach webhooks or analytics.
 */
export function srcWithoutSecrets(src: string): string {
  if (!src) return src;
  const [base = "", query = ""] = src.split("#")[0]!.split("?");
  const ids = String(
    new URLSearchParams([...new URLSearchParams(query)].filter(([name]) => ID_PARAMS.test(name))),
  );
  return ids ? `${base}?${ids}` : base;
}
