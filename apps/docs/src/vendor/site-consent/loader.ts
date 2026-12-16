// site-consent 0.3.1 sha256:c60ec7b9f1f85558. Generated copy: change packages/site-consent in the trackstack repo and run npm run vendor.
import { resolveSite, type ResolvedSite } from './config.ts';
import { createConsent } from './core.ts';

const SETTINGS_LINK = '[data-cc="show-preferences"], a[href="#cookie-preferences"]';
let started = false;

/**
 * The site's config is a JSON data block in the page (not code, so a strict CSP needs no hash for it): resolve it, set Consent Mode
 * defaults and start cookieless analytics, then hand the site over. An invalid config logs what is wrong and loads nothing.
 */
export function bootstrap(win: Window, start: (site: ResolvedSite) => void) {
  try {
    const site = resolveSite(JSON.parse(win.document.getElementById('visitor-prefs-config')?.textContent ?? ''));
    createConsent(site, win).start();
    start(site);
  } catch (error) {
    console.error('[visitor-prefs] not started:', error instanceof Error ? error.message : error);
  }
}

/** The site's own banner CSS: a JSON string in its own data block (set by the component's `styles`), added after the library's. */
export function ownStyles(doc: Pick<Document, 'getElementById'>): string {
  try { return JSON.parse(doc.getElementById('visitor-prefs-styles')?.textContent ?? '""') || ''; } catch { return ''; }
}

/** Banner code waits for load and idle time; a stored decision or the settings link load it at once. `styles` brings the banner CSS. */
export function startVisitorPrefs(site: ResolvedSite, styles: () => Promise<string>) {
  if (started || !site.tools.length) return;
  started = true;
  let ready: Promise<typeof import('./visitor-prefs.ts')> | undefined;
  const prefs = () => (ready ??= Promise.all([import('./visitor-prefs.ts'), styles()]).then(async ([mod, css]) => { await mod.initVisitorPrefs(site, css + ownStyles(document)); return mod; }));
  const decided = () => {
    if (document.cookie.split('; ').some((entry) => entry.startsWith(`${site.cookie.name}=`))) return true;
    try { return Boolean(site.cookie.storageKey && localStorage.getItem(site.cookie.storageKey)); } catch { return false; }
  };
  const schedule = () => {
    if (decided()) prefs();
    else if ('requestIdleCallback' in window) requestIdleCallback(() => prefs(), { timeout: 3000 });
    else setTimeout(prefs, 1500);
  };
  if (document.readyState === 'complete') schedule();
  else addEventListener('load', schedule, { once: true });
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest(SETTINGS_LINK)) return;
    event.preventDefault();
    prefs().then((mod) => mod.showVisitorPrefs());
  }, { capture: true });
}
