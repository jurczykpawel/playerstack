---
layout: ../../../layouts/Docs.astro
title: email-gate — Playerstack
description: Lead capture overlay with secure-by-default Altcha proof-of-work + single-use nonce verification, or opt-in ALTCHA-only mode.
---

# email-gate

An email form before, during, or after a video. In open mode it emits an event without network requests. Hardened mode obtains an ALTCHA challenge and a server-issued nonce for each submission attempt (or, with the opt-in `challengeMode: "altcha"`, only the ALTCHA challenge), then sends the completed form to your endpoint.

Part of [Playerstack](https://github.com/jurczykpawel/playerstack). The standalone script loads the plugin on demand. The `@playerstack/*` packages are not published to npm yet.

## After-video form

```html
<script
  src="https://playerstack.techskills.academy/playerstack.min.js"
  defer
></script>
<player-stack
  src="https://files.example.com/demo.mp4"
  data-config='{
    "emailGate": {
      "enabled": true,
      "at": "after",
      "product": "Selfware",
      "webhookUrl": "https://your-api.com/leads",
      "challengeUrl": "https://your-api.com/challenge?brand=selfware",
      "altchaFormat": "base64",
      "rememberDays": 30,
      "dismissible": true,
      "privacy": {
        "text": "Zostaw maila, a odezwę się w sprawie podobnego rozwiązania.",
        "linkText": "Informacja o prywatności",
        "href": "/privacy/"
      },
      "marketingConsent": {
        "text": "Chcę otrzymywać wiadomości o nowych materiałach i produktach.",
        "version": "2026-10",
        "linkText": "Informacja o prywatności",
        "href": "/privacy/"
      },
      "messages": {
        "title": "Chcesz coś takiego u siebie? Zostaw maila",
        "emailLabel": "Adres email",
        "placeholder": "Ty@example.pl",
        "submit": "Wyślij",
        "verifying": "Sprawdzam zgłoszenie…",
        "solving": "Trwa weryfikacja…",
        "submitting": "Wysyłam…",
        "success": "Dziękuję. Zgłoszenie zostało wysłane.",
        "invalidEmail": "Wpisz poprawny adres email.",
        "rejected": "Zgłoszenie odrzucono. Spróbuj ponownie.",
        "rateLimit": "Za dużo prób. Spróbuj później.",
        "networkError": "Nie udało się wysłać zgłoszenia. Spróbuj ponownie.",
        "dismiss": "Pomiń",
        "consentRequired": "Zaznacz zgodę, aby zapisać się na listę."
      }
    }
  }'
></player-stack>
```

`after` waits for `ended`, independently of `atPercent`. Success or dismissal leaves playback completed. Other triggers pause playback and resume it on success or dismissal. The form appears once per player initialization. Dismissal never writes a memo.

For open mode, omit **both** endpoint URLs. For a pre-roll gate use `at: "before"`; for a mid-roll gate use `at: 30` (seconds) or `atPercent: 50` without `at`. Setting `webhookUrl` without `challengeUrl`, or configuring either with a URL that is not `https:`, disables the plugin. Plain `http:` is accepted only on loopback (`localhost`, `127.0.0.1`, `[::1]`) for local development, because the e-mail address travels to these URLs.

## Config

| Field              | Type                                                                                      | Default                               | Description                                                                                                                                                                                                                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`          | `boolean`                                                                                 | `false`                               | Enable the plugin.                                                                                                                                                                                                                                                                                  |
| `at`               | `"before" \| "after" \| number`                                                           | `"before"` unless `atPercent` is set  | Initialization, `ended`, or elapsed seconds.                                                                                                                                                                                                                                                        |
| `atPercent`        | `number`                                                                                  | —                                     | Threshold percentage of a known duration. With numeric `at`, either threshold triggers the gate; explicit `before`/`after` takes precedence.                                                                                                                                                        |
| `webhookUrl`       | `string`                                                                                  | —                                     | Absolute `https:` submission endpoint (`http:` only on loopback); requires `challengeUrl`.                                                                                                                                                                                                          |
| `challengeUrl`     | `string`                                                                                  | —                                     | Absolute `https:` challenge endpoint (`http:` only on loopback); requires `webhookUrl`.                                                                                                                                                                                                             |
| `altchaFormat`     | `"object" \| "base64"`                                                                    | `"object"`                            | Format of the POST `altcha` field. Mailstack/Selfware uses `base64`.                                                                                                                                                                                                                                |
| `challengeMode`    | `"nonce" \| "altcha"`                                                                     | `"nonce"`                             | `"altcha"` expects a flat ALTCHA challenge and sends no nonce. Only for servers that consume each solution once, atomically; see [Email lead capture security](/docs/security/email-leads).                                                                                                         |
| `product`          | `string`                                                                                  | —                                     | Separate product identifier, 1–100 characters. Empty, whitespace-only, or longer values disable the plugin with `console.warn`.                                                                                                                                                                     |
| `locale`           | `string`                                                                                  | —                                     | Language code sent as `locale` in the submission, for servers that localize their reply (e.g. Mailstack confirmation e-mails). Two lowercase letters with an optional region: `"en"`, `"pl"`, `"en-GB"`. Other values are ignored with `console.warn`. Does not translate the form; use `messages`. |
| `privacy`          | `{ text: string; linkText?: string; href?: string }`                                      | —                                     | Text below the email input, connected with `aria-describedby`. Text is rendered literally. A link requires text and an HTTP(S) or relative URL; uses `rel="noopener noreferrer"`.                                                                                                                   |
| `marketingConsent` | `{ text: string; version: string; linkText?: string; href?: string; required?: boolean }` | —                                     | Optional checkbox; unchecked and not required by default. Text: 1–500 characters; version: 1–64. Invalid/blank values disable the plugin with a warning. Link rules match `privacy`.                                                                                                                |
| `dismissible`      | `boolean`                                                                                 | `true` for `after`, otherwise `false` | Show a dismissal button and allow Escape within the overlay.                                                                                                                                                                                                                                        |
| `messages`         | `Partial<EmailGateMessages>`                                                              | English (table below)                 | Override any viewer-facing message, including accessible input label and live status.                                                                                                                                                                                                               |
| `title`            | `string`                                                                                  | `"Watch the rest"`                    | Legacy heading override; `messages.title` takes precedence.                                                                                                                                                                                                                                         |
| `buttonLabel`      | `string`                                                                                  | `"Continue watching →"`               | Legacy submit override; `messages.submit` takes precedence.                                                                                                                                                                                                                                         |
| `storageKey`       | `string`                                                                                  | `"playerstack:email-gate"`            | Memo prefix; the full key is `<prefix>:<src>`.                                                                                                                                                                                                                                                      |
| `remember`         | `boolean`                                                                                 | `true`                                | Store a timestamp after success; `false` performs no storage reads or writes.                                                                                                                                                                                                                       |
| `rememberDays`     | `number`                                                                                  | No expiry                             | Lifetime in days measured from successful submission. Expired entries are deleted on initialization. Use a finite non-negative value.                                                                                                                                                               |

Storage errors do not prevent the form or playback. Existing timestamp memos remain compatible; without `rememberDays`, existing nonempty memos do not expire. No email or product is stored in the memo. Hosts supply privacy wording and retention appropriate to their service.

### Messages

The input has an accessible label. Validation and progress are announced in a polite `role="status"` region. On success the overlay is removed and the success message stays over the top of the video for five seconds.

Buttons, the email field and the consent row are at least 44 px tall. Submit text is white or black, whichever contrasts better with `--ps-accent`. With `ctaEnd` and `at: "after"`, only the form is shown; the end card appears when the form closes.

| Key               | English default                                |
| ----------------- | ---------------------------------------------- |
| `title`           | Watch the rest                                 |
| `emailLabel`      | Email address                                  |
| `placeholder`     | you@example.com                                |
| `submit`          | Continue watching →                            |
| `verifying`       | Verifying…                                     |
| `solving`         | Solving challenge…                             |
| `submitting`      | Submitting…                                    |
| `success`         | Thank you. Your email was received.            |
| `invalidEmail`    | Please enter a valid email address.            |
| `rejected`        | Submission rejected. Please retry.             |
| `rateLimit`       | Too many requests. Please try again later.     |
| `networkError`    | Could not complete verification. Please retry. |
| `dismiss`         | Skip                                           |
| `consentRequired` | Please select the consent checkbox.            |

## Marketing consent

Consent is separate from the contact request. The checkbox starts unchecked. Its visible label uses the configured `text` literally, without HTML; clicking the label toggles the checkbox. An optional link is separate from the label. The checkbox follows the email/privacy block in Tab order, before submit.

Both the `email-gate:submit` event and hardened POST include the same snapshot taken on submit:

| Configuration / selection | Consent fields                                                                                              |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Not configured            | All three fields omitted.                                                                                   |
| Configured, unchecked     | `marketingConsent: false`; `consentVersion` and `consentText` omitted.                                      |
| Checked                   | `marketingConsent: true`, `consentVersion: <version>`, `consentText: <exact configured text without link>`. |

Open mode emits these fields on the bus without a network request. Hardened mode adds them to the existing POST in both object and base64 ALTCHA formats. Consent does not change the challenge URL, nonce handling, or memo. Retry preserves checkbox state; a new attempt takes a new snapshot. No consent text or selection is stored in the player memo.

Set `marketingConsent.required: true` for a list-only signup that requires consent. The plugin sets the native input `required` attribute and blocks submission before any GET or POST when unchecked. It shows `messages.consentRequired`, sets `aria-invalid="true"`, and focuses the checkbox. Selecting it clears `aria-invalid`. With the default `required: false`, an unchecked form is still sent as a contact request.

The backend must validate the consent boolean and the length of version/text. Only `marketingConsent === true` can authorize its list-signup path. Record consent time on the server together with the verified wording version and canonical server-side text. Client `consentText` describes what the page displayed; treat it as supplemental input, not trusted proof of your server's current wording.

## Integrator requirements

- Allow the page's exact origin on the backend. For Sellf this is a seller domain; an unlisted domain produces 403 and the configured rejection message.
- Set `product` to the backend product slug or UUID (1–100 characters). Product selection and authorization belong to the backend.
- `src` is recording/context data only. Never authorize access, select a product, or construct a redirect from it. It is sent without its `#fragment` and without query parameters other than the video ids `v` (YouTube) and `video`/`channel` (Twitch player), so tokens of signed URLs (`token`, `Signature`, `X-Amz-*`, Vimeo `h`) never reach the webhook.
- Set `messages.success` to match the backend workflow. Every 2xx response is success regardless of body, including empty, non-JSON, or `{ "status": "check_email" }`. The plugin does not parse a successful response body. A backend that requires email confirmation should say so; 2xx does not itself mean access was granted.

For a Sellf list-only form, omit `product`, require consent, and provide endpoint URLs for that instance. For a product form use its slug/UUID:

```ts
emailGate: {
  enabled: true,
  at: "after",
  product: "free-course",
  webhookUrl: "https://your-sellf.example/api/leads/submit",
  challengeUrl: "https://your-sellf.example/api/leads/challenge",
  marketingConsent: {
    text: "Chcę otrzymywać wiadomości o nowych materiałach i produktach.",
    version: "2026-10",
    required: true,
  },
  messages: {
    success: "Sprawdź pocztę i kliknij link w wiadomości, aby potwierdzić zgłoszenie.",
    consentRequired: "Zaznacz zgodę, aby zapisać się na listę.",
  },
}
```

## Hardened mode contract

The public types `EmailGateConfig`, `EmailGateMessages`, `LeadsChallenge`, and `LeadsSubmission` are exported from `@playerstack/plugin-email-gate`.

### 1. GET challenge

Every submission attempt starts with `GET <challengeUrl>`, without credentials (cookies), with `Accept: application/json`. If `product` is configured, the plugin sets a URL-encoded `product` query parameter, preserving other query parameters. The host configures the brand in `challengeUrl`.

Both GET and POST use `credentials: "omit"`. For cross-origin requests, return `Access-Control-Allow-Origin` with the exact embedding origin and allow the required methods and headers in preflight responses. `Access-Control-Allow-Credentials` is not required.

Example: `GET https://your-api.com/challenge?brand=selfware&product=Selfware`

The JSON response has `nonce` at the top level, next to `altcha`:

```json
{
  "altcha": {
    "algorithm": "SHA-256",
    "challenge": "challenge-digest",
    "maxnumber": 100000,
    "salt": "server-salt",
    "signature": "server-signature"
  },
  "nonce": "server-issued-one-time-value"
}
```

`algorithm` supports `SHA-1`, `SHA-256`, and `SHA-512`. `maxnumber` is optional and at most 10,000,000 (ten times the altcha-lib default), so a hostile challenge server cannot pin the viewer's CPU. A flat challenge, missing nonce, `maxnumber` above that bound, or malformed response produces the network-error message and no POST.

The server associates the nonce with the product and a TTL (Mailstack: approximately ten minutes). The first POST carrying a nonce consumes it atomically, **regardless of result**, including invalid ALTCHA, email, product, or a 4xx/5xx response. The server validates the requested product against the brand allowlist and the nonce-bound product. Nonce consumption must precede validation paths returning an error.

The plugin never retains a challenge for another attempt. Every retry fetches a new challenge and nonce; there is no automatic POST retry. Server code must also enforce nonce lifetime and single use.

### 2. POST submission

`POST <webhookUrl>` omits credentials (cookies) and sends `Content-Type: application/json`. `product` and `locale` are omitted when not configured; `product` is independent of the video `src`. With `locale: "en"` the body of both `altchaFormat` variants and both challenge modes also carries `"locale": "en"`; the challenge GET does not.

Default `altchaFormat: "object"` (compatible with existing clients):

```json
{
  "email": "viewer@example.com",
  "src": "https://files.example.com/demo.mp4",
  "product": "Selfware",
  "nonce": "server-issued-one-time-value",
  "altcha": {
    "algorithm": "SHA-256",
    "challenge": "challenge-digest",
    "number": 7,
    "salt": "server-salt",
    "signature": "server-signature"
  }
}
```

For `altchaFormat: "base64"`, the same POST has a string `altcha` field containing standard base64 of the UTF-8 JSON payload `{ algorithm, challenge, number, salt, signature }`. For example, this is a complete serialized POST using illustrative short values:

```json
{
  "email": "viewer@example.com",
  "src": "https://files.example.com/demo.mp4",
  "product": "Selfware",
  "nonce": "server-issued-one-time-value",
  "altcha": "eyJhbGdvcml0aG0iOiJTSEEtMjU2IiwiY2hhbGxlbmdlIjoiYyIsIm51bWJlciI6Nywic2FsdCI6InMiLCJzaWduYXR1cmUiOiJzaWcifQ=="
}
```

The server must support the selected format. These example values illustrate shape, not a valid proof. The form also includes an off-screen `website` field; filled submissions are dropped locally without a POST, event, or memo.

| Response                                                           | Client result                                                                                    |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ |
| Any 2xx from POST                                                  | Emit submit, store memo if enabled, remove overlay, announce success. No response body required. |
| 429                                                                | `messages.rateLimit`; re-enable submit.                                                          |
| Other 4xx                                                          | `messages.rejected`; re-enable submit.                                                           |
| 5xx, transport/JSON error, malformed challenge, or failed solution | `messages.networkError`; re-enable submit.                                                       |

Every failure keeps the form available for retry with a fresh challenge and nonce. Closing or destroying the form while a request is pending prevents later client success or further POSTs; an already-sent POST may still be processed by the server.

## Keyboard and overlay layers

The form scrolls inside its own player-sized overlay when privacy text, consent, or translations make it taller than the video. Content starts at the top when it overflows; smaller forms remain centered. Pointer, touch scrolling, and keyboard focus scroll the overlay, keeping the player itself in place.

When a focused submit button starts a request, focus moves to the email field before the button is disabled. Focus moved outside the player during a request remains outside when it completes.

The email form uses overlay priority 4, above CTA and intro cards (3) and branded thumbnails (2). Covered player controls and lower overlays are `inert` and excluded from Tab until the form closes. Tab and Shift+Tab can continue to the surrounding page.

An after-video form moves player focus into the email field, including body focus after prior player interaction. Focus outside the player remains unchanged. On dismissal, success, or destroy, focus moves to a remaining overlay or returns to the previous player control, with play/controller or thumbnail fallback. Escape closes the form when `dismissible` is enabled. Closing a before/threshold form resumes playback; closing an after form does not restart the video.

## Events

| Name                 | Payload                                                                                                                           | When                                                                                            |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `email-gate:submit`  | `{ email: string; product?: string; locale?: string; marketingConsent?: boolean; consentVersion?: string; consentText?: string }` | POST accepted, or valid open-mode submission. `product` and `locale` omitted if not configured. |
| `email-gate:dismiss` | `{}`                                                                                                                              | Dismissal button or Escape when dismissible; no memo.                                           |

## License

Apache-2.0.
