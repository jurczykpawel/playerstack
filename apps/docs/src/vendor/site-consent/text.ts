// site-consent 0.3.1 sha256:c60ec7b9f1f85558. Generated copy: change packages/site-consent in the trackstack repo and run npm run vendor.
// The consent text of a site without its own (PL and EN). The site only declares which tools it loads, and the text names exactly
// those. Any change of a word raises CONSENT_TEXT_REVISION (site-consent-config.test.ts enforces it): visitors who agreed to an
// older text are asked again.
import type { Translation } from 'vanilla-cookieconsent';

export const CONSENT_TEXT_REVISION = 1;
/** Tools that need consent; both run as tags of the page's GTM container. */
export type ConsentTool = 'ga4' | 'meta-pixel' | 'tiktok-pixel';
export interface ConsentTextInput { lang?: string; tools: ConsentTool[]; umami: boolean; sgtm: boolean; cookieName: string; policyHref: string }

const pl = {
  title: 'Pliki cookie',
  umami: 'Umami liczy odwiedziny bez plików cookie.',
  ask: (also: boolean, tools: string) => `Za Twoją zgodą włączymy ${also ? 'też ' : ''}${tools}.`,
  tool: { ga4: 'Google Analytics (statystyki odwiedzin)', 'meta-pixel': 'Meta Pixel (skuteczność reklam i remarketing)', 'tiktok-pixel': 'TikTok Pixel (skuteczność reklam na TikToku)' },
  and: ' i ',
  list: ', ',
  withdraw: 'Zgodę cofniesz w każdej chwili linkiem „Ustawienia cookies” w stopce.',
  revision: 'Zmieniła się treść zgody, więc prosimy o wybór jeszcze raz.',
  acceptAll: 'Akceptuję wszystko',
  necessaryOnly: 'Tylko niezbędne',
  manage: 'Ustawienia',
  policy: 'Polityka prywatności',
  settings: 'Ustawienia cookies',
  save: 'Zapisz wybór',
  close: 'Zamknij',
  choose: 'Wybierz, na co się zgadzasz.',
  umamiAlways: 'Umami liczy odwiedziny bez plików cookie i działa niezależnie od tego wyboru.',
  necessary: 'Niezbędne',
  necessaryText: (cookie: string) => `Plik cookie ${cookie} zapamiętuje Twój wybór. Zawsze włączone.`,
  analytics: 'Analityka',
  analyticsText: 'Google Analytics 4 pokazuje nam, jak odwiedzający korzystają ze strony. Zapisuje pliki cookie <code>_ga</code> i <code>_ga_*</code>. Włącza się przez Google Tag Manager dopiero po Twojej zgodzie.',
  sgtm: 'Dane trafiają do Google przez nasz serwer pomiarowy.',
  marketing: 'Marketing',
  marketingMeta: 'Meta Pixel mierzy skuteczność naszych reklam i pozwala pokazywać je ponownie osobom, które odwiedziły stronę (remarketing). Wysyła dane o wizycie do Meta i zapisuje plik cookie <code>_fbp</code>, a gdy wejdziesz z linku na Facebooku albo Instagramie, także <code>_fbc</code>.',
  marketingTiktok: 'TikTok Pixel mierzy skuteczność naszych reklam na TikToku. Wysyła dane o wizycie do TikToka i zapisuje pliki cookie <code>_ttp</code> (13 miesięcy) i <code>ttcsid*</code>.',
  marketingLoad: (both: boolean) => `${both ? 'Oba włączają' : 'Włącza'} się przez Google Tag Manager dopiero po Twojej zgodzie.`,
  more: 'Więcej informacji',
};
type Dictionary = typeof pl;
const en: Dictionary = {
  title: 'Cookies',
  umami: 'Umami counts visits without cookies.',
  ask: (also, tools) => `With your consent we ${also ? 'also ' : ''}turn on ${tools}.`,
  tool: { ga4: 'Google Analytics (visit statistics)', 'meta-pixel': 'Meta Pixel (ad performance and remarketing)', 'tiktok-pixel': 'TikTok Pixel (ad performance on TikTok)' },
  and: ' and ',
  list: ', ',
  withdraw: 'You can withdraw consent at any time with the “Cookie settings” link in the footer.',
  revision: 'The consent details have changed, so we are asking again.',
  acceptAll: 'Accept all',
  necessaryOnly: 'Necessary only',
  manage: 'Settings',
  policy: 'Privacy policy',
  settings: 'Cookie settings',
  save: 'Save choice',
  close: 'Close',
  choose: 'Choose what you agree to.',
  umamiAlways: 'Umami counts visits without cookies and runs whatever you choose.',
  necessary: 'Necessary',
  necessaryText: cookie => `The ${cookie} cookie remembers your choice. Always on.`,
  analytics: 'Analytics',
  analyticsText: 'Google Analytics 4 shows us how visitors use the site. It sets the <code>_ga</code> and <code>_ga_*</code> cookies. It loads through Google Tag Manager only after you agree.',
  sgtm: 'The data reaches Google through our measurement server.',
  marketing: 'Marketing',
  marketingMeta: 'Meta Pixel measures how our ads perform and lets us show them again to people who visited the site (remarketing). It sends data about your visit to Meta and sets the <code>_fbp</code> cookie, plus <code>_fbc</code> if you arrive from a link on Facebook or Instagram.',
  marketingTiktok: 'TikTok Pixel measures how our ads perform on TikTok. It sends data about your visit to TikTok and sets the <code>_ttp</code> (13 months) and <code>ttcsid*</code> cookies.',
  marketingLoad: (both) => `${both ? 'Both load' : 'It loads'} through Google Tag Manager only after you agree.`,
  more: 'More information',
};
const dictionaries = { pl, en };
/** `en` and `en-GB` read English; every other language reads Polish. */
export const langKey = (lang?: string | null): keyof typeof dictionaries => {
  const key = (lang ?? '').toLowerCase().split('-')[0] as string;
  return key in dictionaries ? (key as keyof typeof dictionaries) : 'pl';
};
const dictionary = (lang?: string) => dictionaries[langKey(lang)];
const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** Label of the footer link that opens the preferences. */
export const consentLinkLabel = (lang?: string) => dictionary(lang).settings;

export function consentTranslation({ lang, tools, umami, sgtm, cookieName, policyHref }: ConsentTextInput): Translation {
  const t = dictionary(lang);
  const has = (tool: ConsentTool) => tools.includes(tool);
  const named = tools.map(tool => t.tool[tool]);
  const marketing = [has('meta-pixel') && t.marketingMeta, has('tiktok-pixel') && t.marketingTiktok, t.marketingLoad(has('meta-pixel') && has('tiktok-pixel'))].filter(Boolean).join(' ');
  const policy = `<a href="${escape(policyHref)}">${t.policy}</a>`;
  const description = ['{{revisionMessage}}', umami && t.umami, t.ask(umami, [named.slice(0, -1).join(t.list), named.at(-1)].filter(Boolean).join(t.and)), t.withdraw];
  return {
    consentModal: {
      title: t.title,
      description: description.filter(Boolean).join(' '),
      revisionMessage: t.revision,
      acceptAllBtn: t.acceptAll,
      acceptNecessaryBtn: t.necessaryOnly,
      showPreferencesBtn: t.manage,
      footer: policy,
    },
    preferencesModal: {
      title: t.settings,
      acceptAllBtn: t.acceptAll,
      acceptNecessaryBtn: t.necessaryOnly,
      savePreferencesBtn: t.save,
      closeIconLabel: t.close,
      sections: [
        { description: [t.choose, umami && t.umamiAlways].filter(Boolean).join(' ') },
        { title: t.necessary, description: t.necessaryText(`<code>${escape(cookieName)}</code>`), linkedCategory: 'necessary' },
        ...(has('ga4') ? [{ title: t.analytics, description: [t.analyticsText, sgtm && t.sgtm].filter(Boolean).join(' '), linkedCategory: 'analytics' }] : []),
        ...(has('meta-pixel') || has('tiktok-pixel') ? [{ title: t.marketing, description: marketing, linkedCategory: 'marketing' }] : []),
        { title: t.more, description: policy },
      ],
    },
  };
}
