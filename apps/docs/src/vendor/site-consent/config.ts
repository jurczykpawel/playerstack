// site-consent 0.3.1 sha256:c60ec7b9f1f85558. Generated copy: change packages/site-consent in the trackstack repo and run npm run vendor.
// What a site says about itself (SiteConsentConfig) and everything derived from it. Pure: used by the page, the build (CSP) and tests.
import type { CookieConsentConfig, Translation } from 'vanilla-cookieconsent';
import { CONSENT_TEXT_REVISION, consentTranslation, langKey, type ConsentTool } from './text.ts';

export type { ConsentTool };
export type Category = 'analytics' | 'marketing';

/** The one configuration of a site: the Astro component, the plain script and the CSP build step all read it. */
export interface SiteConsentConfig {
  /** Web container id (GTM-…). Without it (or the placeholder GTM-XXXXXXX) nothing that needs consent loads and no banner is shown. */
  gtmId?: string;
  /** Tools the container really loads; the banner names exactly these. Required with gtmId. */
  tools?: ConsentTool[];
  /** Directory on the page's own host that serves the container (Google tag gateway), e.g. `/r9b5/`. After consent `<path>?id=<gtmId>`
   *  is loaded from there, and from Google when it does not answer in time. Without it: Google only. */
  gtmPath?: string;
  /** Server-side GTM transport origins. Default: the shared TechSkills server. `[]` = the tags talk to Google directly. */
  sgtmOrigins?: string[];
  /** Cookieless Umami: loads without consent. `domains` limits counting to these hostnames (default: the current one). */
  umami?: { websiteId?: string; src?: string; domains?: string };
  /** Sent as `source_brand` with the consent defaults and with every `cookieconsent_change`; the server container filters on it. */
  sourceBrand?: string;
  cookie?: {
    /** Consent cookie, as named in the page's privacy policy. */
    name?: string;
    days?: number;
    /** Registrable domain: the decision is shared with its subdomains while the page runs on it. */
    domain?: string;
    /** Turns on the localStorage copy that puts the decision back when the browser drops the cookie (Safari limits script-set cookies). */
    storageKey?: string;
  };
  /** Raise to ask everyone again after the banner text or vendors change (the module's own text and the tool set already do). */
  revision?: number;
  /** Language of the generated text and of the banner's default; without it the document language. */
  lang?: string;
  /** Privacy policy link of the generated text. Needed only where the text is made (the component, the banner), not to read the config for the CSP; not needed with `translations`. */
  policyHref?: string;
  /** Own texts, keyed by language, instead of the generated PL/EN text. The document language picks one, the first is the default. */
  translations?: Record<string, Translation>;
}
export interface ResolvedSite {
  gtmId?: string;
  gtmPath?: string;
  tools: ConsentTool[];
  sgtmOrigins: string[];
  umami?: { websiteId: string; src: string; domains?: string };
  sourceBrand?: string;
  cookie: { name: string; days: number; domain?: string; storageKey?: string };
  revision?: number;
  lang?: string;
  policyHref?: string;
  translations?: Record<string, Translation>;
}

export const SGTM_ORIGIN = 'https://t.techskills.academy';
export const UMAMI_SRC = 'https://stats.techskills.academy/script.js';
const TOOL_CATEGORY: Record<ConsentTool, Category> = { ga4: 'analytics', 'meta-pixel': 'marketing', 'tiktok-pixel': 'marketing' };
const KNOWN_TOOLS = Object.keys(TOOL_CATEGORY) as ConsentTool[];
const NAME = /^[a-z0-9_]+$/;
const GTM_ID = /^GTM-[A-Z0-9]+$/;
const GTM_PLACEHOLDER = /^GTM-X+$/;
/** A directory on the page's host: no other host, query or dot segments. */
const GTM_PATH = /^\/(?:[A-Za-z0-9_-]+\/)+$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** Cookies each category's tags set; erased when the category is withdrawn. */
const COOKIES: Record<Category, (string | RegExp)[]> = {
  analytics: [/^_ga/, '_gid', /^_clck/, /^_clsk/],
  marketing: ['_fbp', '_fbc', '_ttp', /^ttcsid/, '_gcl_au'],
};

const usable = (gtmId?: string) => Boolean(gtmId) && !GTM_PLACEHOLDER.test(gtmId!);
const isOrigin = (value: string) => { try { return new URL(value).protocol === 'https:'; } catch { return false; } };

/** Every problem of the config at once; returns the config when there is none. */
export function validateConfig(config: SiteConsentConfig): SiteConsentConfig {
  const { sourceBrand, gtmId, tools = [], gtmPath, sgtmOrigins, umami, cookie, revision, translations } = config;
  const checks: [boolean, string][] = [
    [sourceBrand === undefined || NAME.test(sourceBrand), 'sourceBrand: lowercase letters, digits or _'],
    [tools.every((tool) => KNOWN_TOOLS.includes(tool)), `tools: only ${KNOWN_TOOLS.join(', ')} (unknown: ${tools.filter((tool) => !KNOWN_TOOLS.includes(tool)).join(', ')})`],
    [!gtmId || usable(gtmId) === false || GTM_ID.test(gtmId), 'gtmId: GTM-XXXXXXX'],
    [!usable(gtmId) || tools.length > 0, `tools: ${gtmId} is set but tools is empty; declare what the container loads (${KNOWN_TOOLS.join(', ')})`],
    [!gtmPath || GTM_PATH.test(gtmPath), `gtmPath: ${gtmPath} is not a directory on the page host such as /r9b5/`],
    [(sgtmOrigins ?? []).every(isOrigin), 'sgtmOrigins: https URLs'],
    [!umami?.websiteId || UUID.test(umami.websiteId), 'umami.websiteId: UUID'],
    [!umami?.src || /^https:\/\/[^/]+\//.test(umami.src), 'umami.src: https URL of script.js'],
    [!cookie?.name || NAME.test(cookie.name), 'cookie.name: lowercase letters, digits or _'],
    [!cookie?.storageKey || NAME.test(cookie.storageKey), 'cookie.storageKey: lowercase letters, digits or _'],
    [!cookie?.domain || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]+$/.test(cookie.domain), 'cookie.domain: registrable domain without leading dot'],
    [cookie?.days === undefined || (Number.isInteger(cookie.days) && cookie.days > 0), 'cookie.days: integer > 0'],
    [revision === undefined || (Number.isInteger(revision) && revision >= 0), 'revision: integer >= 0'],
    [!translations || (Object.values(translations).length > 0 && Object.values(translations).every((t) => t.consentModal && t.preferencesModal)), 'translations: at least one language with consentModal and preferencesModal'],
  ];
  const problems = checks.filter(([ok]) => !ok).map(([, message]) => message);
  if (problems.length) throw new Error(`Invalid site consent config:\n- ${problems.join('\n- ')}`);
  return config;
}

export function resolveSite(config: SiteConsentConfig): ResolvedSite {
  validateConfig(config);
  const { gtmId: id, gtmPath, tools = [], sgtmOrigins, umami, cookie, ...rest } = config;
  const gtmId = usable(id) ? id : undefined;
  const { websiteId, src, domains } = umami ?? {};
  return {
    ...rest,
    gtmId,
    gtmPath: gtmId ? gtmPath || undefined : undefined,
    tools: gtmId ? KNOWN_TOOLS.filter((tool) => tools.includes(tool)) : [],
    sgtmOrigins: (sgtmOrigins ?? [SGTM_ORIGIN]).map((url) => new URL(url).origin),
    umami: websiteId ? { websiteId, src: src || UMAMI_SRC, domains } : undefined,
    cookie: { name: cookie?.name ?? 'cc_cookie', days: cookie?.days ?? 182, ...(cookie?.domain && { domain: cookie.domain }), ...(cookie?.storageKey && { storageKey: cookie.storageKey }) },
  };
}

export const consentCategories = (site: ResolvedSite): Category[] => site.tools.map((tool) => TOOL_CATEGORY[tool]);

/** Text revision, the site's own revision and the set of tools: a new text or a newly added tool asks the visitor again. Never 0. */
export const consentRevision = (site: ResolvedSite) =>
  ((site.translations ? 0 : CONSENT_TEXT_REVISION) + (site.revision ?? 0)) * 10 + site.tools.reduce((bits, tool) => bits | (1 << KNOWN_TOOLS.indexOf(tool)), 0);

/** Domains above the current one: GA and the Pixel set their cookies there, e.g. `.techskills.academy`. */
function parentDomains(hostname: string): string[] {
  if (/^[\d.]+$/.test(hostname)) return [];
  const labels = hostname.split('.');
  return labels.slice(1, -1).map((_, i) => `.${labels.slice(i + 1).join('.')}`);
}

/** The domain of the consent cookie: the shared one while the page runs on it, otherwise the page host. */
export function cookieDomain({ cookie }: ResolvedSite, hostname: string) {
  const shared = Boolean(cookie.domain) && (hostname === cookie.domain || hostname.endsWith(`.${cookie.domain}`));
  return { shared, domain: shared ? `.${cookie.domain}` : hostname };
}

/** Where the generated text is made: a banner (tools) without own translations cannot do without the privacy policy link. */
export function requirePolicyHref(site: ResolvedSite) {
  if (site.tools.length > 0 && !site.translations && !site.policyHref) throw new Error('Invalid site consent config:\n- policyHref: the privacy policy link, required unless translations bring their own');
}

export function cookieConsentOptions(site: ResolvedSite, hostname: string, documentLang = ''): CookieConsentConfig {
  requirePolicyHref(site);
  const { shared, domain } = cookieDomain(site, hostname);
  const domains = [...new Set([undefined, ...parentDomains(hostname), ...(shared ? [domain] : [])])];
  const optional = (category: Category) => ({
    enabled: false,
    autoClear: { cookies: domains.flatMap((d) => COOKIES[category].map((name) => (d ? { name, domain: d } : { name }))) },
  });
  const documentKey = documentLang.toLowerCase().split('-')[0] as string;
  const own = site.translations;
  const lang = site.lang ?? (own ? documentKey : langKey(documentKey));
  const generated = { [lang]: consentTranslation({ lang, tools: site.tools, umami: Boolean(site.umami), sgtm: site.sgtmOrigins.length > 0, cookieName: site.cookie.name, policyHref: site.policyHref ?? '' }) };
  return {
    revision: consentRevision(site),
    cookie: { name: site.cookie.name, domain, expiresAfterDays: site.cookie.days, sameSite: 'Lax', path: '/' },
    guiOptions: {
      consentModal: { layout: 'box', position: 'bottom right', equalWeightButtons: true, flipButtons: false },
      preferencesModal: { layout: 'box', equalWeightButtons: true, flipButtons: false },
    },
    categories: {
      necessary: { enabled: true, readOnly: true },
      ...Object.fromEntries(consentCategories(site).map((category) => [category, optional(category)])),
    },
    language: own
      ? { default: lang in own ? lang : Object.keys(own)[0], translations: own }
      : { default: lang, translations: generated },
  };
}

/** Consent Mode v2 signals for the accepted categories. */
export function consentModeUpdate(accepted: string[]) {
  const signal = (category: Category) => (accepted.includes(category) ? 'granted' : 'denied');
  return {
    analytics_storage: signal('analytics'),
    ad_storage: signal('marketing'), ad_user_data: signal('marketing'), ad_personalization: signal('marketing'),
    functionality_storage: 'granted', security_storage: 'granted',
  };
}
