// site-consent 0.3.1 sha256:c60ec7b9f1f85558. Generated copy: change packages/site-consent in the trackstack repo and run npm run vendor.
import { acceptedCategory, run, showPreferences } from 'vanilla-cookieconsent';
import type { ResolvedSite } from './config.ts';
import { createConsent } from './core.ts';

/** `styles`: the banner CSS (the library's, plus the site's own when it has them); the entry that bundles the CSS passes it in. */
export async function initVisitorPrefs(site: ResolvedSite, styles: string) {
  const consent = createConsent(site, window);
  consent.pausePixelOnClicks(() => acceptedCategory('marketing'));
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: styles }));
  consent.restore();
  await run(consent.options());
  // Astro's <ClientRouter /> swaps `body` on navigation and drops the library's #cc-main with it: put it back into the new one.
  const main = document.getElementById('cc-main');
  if (main) document.addEventListener('astro:after-swap', () => { if (!main.isConnected) document.body.appendChild(main); });
}

export const showVisitorPrefs = () => showPreferences();
