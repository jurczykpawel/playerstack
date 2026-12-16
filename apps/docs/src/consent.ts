import type { SiteConsentConfig } from "./vendor/site-consent/config";

// Shared consent module (site-consent, vendored from the trackstack repo): Consent Mode defaults,
// cookieless Umami, banner, GTM after consent. Meta Pixel and GA4 run as tags of the GTM container.
export const consent: SiteConsentConfig = {
  gtmId: import.meta.env.PUBLIC_GTM_ID,
  tools: ["ga4", "meta-pixel"],
  umami: {
    websiteId: import.meta.env.PUBLIC_UMAMI_WEBSITE_ID,
    src: import.meta.env.PUBLIC_UMAMI_SRC,
    domains: "playerstack.techskills.academy",
  },
  sourceBrand: "playerstack",
  cookie: { name: "playerstack_consent", days: 365 },
  policyHref: "https://techskills.academy/polityka-prywatnosci",
};
