import {
  activateOverlay,
  type PlayerstackPlugin,
  type PlayerstackContext,
} from "@playerstack/core";
import { loadHardened } from "./load-hardened";
import { loadOptionalFields } from "./load-optional-fields";
type OptionalFields = typeof import("./optional-fields");
import type { LeadsSubmission } from "./types";

export type { LeadsChallenge, LeadsSubmission } from "./types";

export interface EmailGateConfig {
  enabled?: boolean;
  privacy?: { text: string; linkText?: string; href?: string };
  marketingConsent?: {
    text: string;
    version: string;
    linkText?: string;
    href?: string;
    required?: boolean;
  };
  product?: string;
  /** Language code sent with the submission, e.g. "en" or "en-GB"; other values are ignored. */
  locale?: string;
  dismissible?: boolean;
  messages?: Partial<EmailGateMessages>;
  remember?: boolean;
  rememberDays?: number;
  altchaFormat?: "object" | "base64";
  /**
   * "nonce" (default): challenge is `{altcha, nonce}` and the nonce is echoed back.
   * "altcha": challenge is the flat ALTCHA object and no nonce is sent. Use ONLY with
   * a server that consumes each ALTCHA solution once, atomically; it alone stops replay.
   */
  challengeMode?: "nonce" | "altcha";
  /** "before" shows on init, "after" on ended. Numbers are seconds; use `atPercent` for percentages. */
  at?: "before" | "after" | number;
  /** Optional percent threshold (0-100) of duration. */
  atPercent?: number;
  /**
   * Where to POST the LeadsSubmission. REQUIRED together with `challengeUrl`.
   * Without both, the plugin runs in "open" mode — emits `email-gate:submit` on
   * the event bus only, no network call.
   */
  webhookUrl?: string;
  /**
   * Where to GET the LeadsChallenge from. REQUIRED whenever `webhookUrl` is set.
   * Without it, the plugin REFUSES to render — secure-by-default.
   */
  challengeUrl?: string;
  /** Localstorage key prefix. One slot per src. */
  storageKey?: string;
  /** Heading text inside the form. */
  title?: string;
  /** Submit button label. */
  buttonLabel?: string;
}

export interface EmailGateMessages {
  title: string;
  emailLabel: string;
  placeholder: string;
  submit: string;
  verifying: string;
  solving: string;
  submitting: string;
  success: string;
  invalidEmail: string;
  rejected: string;
  rateLimit: string;
  networkError: string;
  dismiss: string;
  consentRequired: string;
}

type FormMessages = Omit<
  EmailGateMessages,
  "solving" | "submitting" | "rejected" | "rateLimit" | "consentRequired"
>;

const defaultMessages: FormMessages = {
  title: "Watch the rest",
  emailLabel: "Email address",
  placeholder: "you@example.com",
  submit: "Continue watching →",
  verifying: "Verifying…",
  success: "Thank you. Your email was received.",
  invalidEmail: "Please enter a valid email address.",
  networkError: "Could not complete verification. Please retry.",
  dismiss: "Skip",
};

function hasMemo(cfg: EmailGateConfig, key: string): boolean {
  if (cfg.remember === false) return false;
  try {
    const memo = localStorage.getItem(key);
    if (!memo) return false;
    if (cfg.rememberDays !== undefined) {
      const timestamp = Date.parse(memo);
      if (!Number.isFinite(timestamp) || Date.now() >= timestamp + cfg.rememberDays * 86400000) {
        localStorage.removeItem(key);
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function saveMemo(cfg: EmailGateConfig, key: string): void {
  if (cfg.remember === false) return;
  try {
    localStorage.setItem(key, new Date().toISOString());
  } catch {
    /* Storage is optional. */
  }
}

interface GateState {
  dead: boolean;
  shown: boolean;
  busy: boolean;
  touched: boolean;
  overlay?: HTMLElement;
  status?: HTMLElement;
  release?: () => void;
  unlisten?: () => void;
  stop: () => void;
}

const states = new WeakMap<PlayerstackContext, GateState>();

/** The e-mail travels to these URLs: https, or plain http on loopback for local development. */
function isSecureEndpoint(href: string | undefined): boolean {
  try {
    const { protocol, hostname } = new URL(href!);
    return (
      protocol === "https:" ||
      (protocol === "http:" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(hostname))
    );
  } catch {
    return false;
  }
}

export const emailGatePlugin: PlayerstackPlugin = {
  name: "email-gate",
  async init(ctx: PlayerstackContext): Promise<void> {
    const cfg = (ctx.config as { emailGate?: EmailGateConfig }).emailGate;
    if (!cfg?.enabled) return;

    // Both URLs are required together. Plugin will not render with just one.
    if (cfg.webhookUrl && !cfg.challengeUrl) {
      console.error("[playerstack] email-gate: missing `challengeUrl`.");
      return;
    }

    // If either URL is configured, both must be https (http only on loopback).
    // Mixed / invalid URLs disable the plugin entirely — no partial fetches.
    if (cfg.webhookUrl || cfg.challengeUrl) {
      if (!isSecureEndpoint(cfg.webhookUrl) || !isSecureEndpoint(cfg.challengeUrl)) {
        console.error(
          "[playerstack] email-gate: `webhookUrl` and `challengeUrl` must both be https URLs. Plugin disabled.",
        );
        return;
      }
    }

    const memoKey = `${cfg.storageKey ?? "playerstack:email-gate"}:${ctx.config.src}`;
    if (hasMemo(cfg, memoKey)) {
      return;
    }

    const at = cfg.at ?? (cfg.atPercent === undefined ? "before" : undefined);
    const instance: GateState = {
      dead: false,
      shown: false,
      busy: false,
      touched: false,
      stop: () => {
        if (instance.dead) return;
        instance.dead = true;
        instance.unlisten?.();
        instance.unlisten = undefined;
        ctx.container.removeEventListener("focusin", onInteraction);
        ctx.container.removeEventListener("pointerdown", onInteraction);
        releaseOverlay(instance);
        instance.overlay?.remove();
        instance.status?.remove();
      },
    };
    const onInteraction = () => {
      instance.touched = true;
    };
    ctx.container.addEventListener("focusin", onInteraction);
    ctx.container.addEventListener("pointerdown", onInteraction);
    states.set(ctx, instance);
    let optional: OptionalFields | undefined;
    const fields =
      cfg.privacy || cfg.marketingConsent !== undefined || (cfg.product ?? cfg.locale) !== undefined
        ? loadOptionalFields().catch(() => undefined)
        : undefined;

    const show = async () => {
      if (instance.shown || instance.dead) return;
      instance.shown = true;
      instance.unlisten?.();
      instance.unlisten = undefined;
      if (fields) {
        optional = await fields;
        if (instance.dead || !instance.shown) return;
        if (!optional) optional = await loadOptionalFields().catch(() => undefined);
        if (instance.dead || !instance.shown) return;
        if (optional && !optional.validConfig(cfg)) {
          instance.stop();
          return;
        }
      }

      const player = ctx.mediaPlayer as HTMLElement & { pause?: () => void };
      player.pause?.();
      releaseOverlay(instance);
      if (instance.dead) return;
      instance.overlay?.remove();
      const overlay = renderOverlay(
        cfg,
        ctx,
        memoKey,
        instance,
        optional,
        fields && !optional ? show : undefined,
      );
      ctx.container.appendChild(overlay);
      instance.release = activateOverlay(ctx.container, overlay, 4, instance.touched);
      if (instance.dead) releaseOverlay(instance);
    };

    if (at === "before") {
      await show();
    } else if (at === "after") {
      ctx.mediaPlayer.addEventListener("ended", show);
      instance.unlisten = () => ctx.mediaPlayer.removeEventListener("ended", show);
    } else {
      const seconds = typeof at === "number" ? at : undefined;
      const atPercent = cfg.atPercent;
      const onTime = () => {
        const player = ctx.mediaPlayer as HTMLElement & {
          currentTime?: number;
          duration?: number;
        };
        const t = player.currentTime ?? 0;
        const d = player.duration ?? 0;
        const triggerSeconds = seconds !== undefined && t >= seconds;
        const triggerPercent = atPercent !== undefined && d > 0 && (t / d) * 100 >= atPercent;
        if (triggerSeconds || triggerPercent) show();
      };
      ctx.mediaPlayer.addEventListener("timeupdate", onTime);
      instance.unlisten = () => ctx.mediaPlayer.removeEventListener("timeupdate", onTime);
    }
  },
  destroy(ctx: PlayerstackContext): void {
    const instance = states.get(ctx);
    if (!instance) return;
    if (states.get(ctx) === instance) states.delete(ctx);
    instance.stop();
  },
};

function releaseOverlay(instance: GateState): void {
  const release = instance.release;
  instance.release = undefined;
  release?.();
}

function renderOverlay(
  cfg: EmailGateConfig,
  ctx: PlayerstackContext,
  memoKey: string,
  instance: GateState,
  optional?: OptionalFields,
  retry?: () => void,
): HTMLElement {
  const isActive = () => !instance.dead;
  const release = () => releaseOverlay(instance);
  const messages: FormMessages = {
    ...defaultMessages,
    title: cfg.title ?? defaultMessages.title,
    submit: cfg.buttonLabel ?? defaultMessages.submit,
    ...cfg.messages,
  };
  const overlay = document.createElement("div");
  instance.overlay = overlay;
  const active = () => isActive() && overlay.isConnected;
  overlay.className = "playerstack-email-gate";
  overlay.style.cssText =
    "position:absolute;inset:0;display:flex;align-items:flex-start;justify-content:center;" +
    "overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;box-sizing:border-box;" +
    "background:rgba(0,0,0,0.85);color:#fff;padding:24px;z-index:4;";

  const form = document.createElement("form");
  form.noValidate = true;
  form.style.cssText =
    "display:grid;gap:12px;max-width:420px;width:100%;text-align:center;margin:auto;flex-shrink:0;";

  const heading = document.createElement("h3");
  heading.textContent = messages.title;
  heading.style.cssText = "margin:0;font-size:22px;font-weight:600;";
  form.appendChild(heading);

  const input = document.createElement("input");
  input.type = "email";
  input.name = "email";
  input.required = true;
  input.placeholder = messages.placeholder;
  input.setAttribute("aria-label", messages.emailLabel);
  input.autocomplete = "email";
  input.style.cssText =
    "min-height:44px;box-sizing:border-box;padding:10px 12px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);" +
    "background:rgba(255,255,255,0.05);color:#fff;font-size:15px;";
  if (!retry) form.appendChild(input);

  const consentInput = optional?.renderFields(cfg, form, input, isActive);

  // Honeypot — invisible field. Bots fill every input; humans don't see this.
  const honey = document.createElement("input");
  honey.type = "text";
  honey.name = "website";
  honey.tabIndex = -1;
  honey.autocomplete = "off";
  honey.setAttribute("aria-hidden", "true");
  honey.style.cssText = "position:absolute;left:-10000px;opacity:0;pointer-events:none;";
  if (!retry) form.appendChild(honey);

  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = messages.submit;
  submit.style.cssText =
    "min-height:44px;padding:10px 16px;border-radius:6px;border:none;background:var(--ps-accent,#008aff);" +
    "color:var(--ps-on-accent,#fff);font-weight:600;cursor:pointer;";
  form.appendChild(submit);

  const status = document.createElement("p");
  instance.status = status;
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.className = "playerstack-email-gate-status";
  status.style.cssText = "margin:0;font-size:13px;min-height:1.2em;opacity:0.85;";
  form.appendChild(status);
  if (retry) status.textContent = messages.networkError;

  const dismissible = cfg.dismissible ?? cfg.at === "after";
  if (dismissible) {
    const dismiss = () => {
      if (!active()) return;
      instance.shown = false;
      release();
      if (!isActive()) return;
      overlay.remove();
      ctx.events.emit("email-gate:dismiss", {});
      if (isActive() && cfg.at !== "after") resumePlayback(ctx);
    };
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = messages.dismiss;
    button.style.cssText =
      "min-height:44px;padding:8px 16px;border-radius:6px;border:1px solid rgba(255,255,255,0.4);" +
      "background:transparent;color:#fff;cursor:pointer;";
    button.addEventListener("click", dismiss);
    form.append(button);
    overlay.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss();
      }
    });
  }

  async function handleSubmit(email: string, consent: ConsentFields): Promise<void> {
    const success = () => {
      if (!active()) return;
      saveMemo(cfg, memoKey);
      if (!active()) return;
      ctx.events.emit("email-gate:submit", {
        email,
        ...consent,
        ...(cfg.product === undefined ? {} : { product: cfg.product }),
      });
      if (!active()) return;
      status.textContent = messages.success;
      release();
      if (!active()) return;
      // On top of the video: the player clips anything placed below it.
      status.style.cssText =
        "position:absolute;top:8px;left:8px;right:8px;z-index:4;margin:0;padding:8px;" +
        "border-radius:6px;background:#000;color:#fff;text-align:center;";
      ctx.container.append(status);
      setTimeout(() => status.remove(), 5000);
      overlay.remove();
      if (cfg.at !== "after") resumePlayback(ctx);
    };
    const fail = () => {
      if (!active()) return;
      instance.busy = false;
      submit.disabled = false;
    };

    if (!cfg.webhookUrl || !cfg.challengeUrl) {
      success();
      return;
    }

    const challengeUrl = new URL(cfg.challengeUrl);
    if (cfg.product !== undefined) challengeUrl.searchParams.set("product", cfg.product);
    const response = fetch(challengeUrl.href, {
      credentials: "omit",
      headers: { Accept: "application/json" },
    }).then(
      (value) => ({ value }),
      () => ({}),
    );
    const { submitChallenge } = await loadHardened();
    if (!active()) return;
    await submitChallenge({
      cfg,
      src: ctx.config.src,
      email,
      consent,
      response,
      active,
      success,
      fail,
      setStatus: (message) => {
        status.textContent = message;
      },
    });
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!active() || instance.busy || submit.disabled) return;
    if (retry) {
      instance.shown = false;
      void retry();
      return;
    }
    if (honey.value) {
      // Bot tripped the honeypot. Pretend success silently — no signal back.
      release();
      if (!isActive()) return;
      overlay.remove();
      return;
    }
    const email = input.value.trim();
    if (!email || !input.checkValidity()) {
      status.textContent = messages.invalidEmail;
      return;
    }

    const consent = optional ? optional.readConsent(cfg, consentInput, status) : {};
    if (!consent) return;

    instance.busy = true;
    if (overlay.ownerDocument.activeElement === submit) {
      input.focus();
      if (!active()) return;
    }
    submit.disabled = true;
    status.textContent = messages.verifying;

    void handleSubmit(email, consent).catch(() => {
      if (!active()) return;
      instance.busy = false;
      submit.disabled = false;
      status.textContent = messages.networkError;
    });
  });

  overlay.appendChild(form);
  return overlay;
}

type ConsentFields = Pick<
  LeadsSubmission,
  "marketingConsent" | "consentVersion" | "consentText" | "locale"
>;

function resumePlayback(ctx: PlayerstackContext): void {
  const player = ctx.mediaPlayer as HTMLElement & { play?: () => Promise<void> | void };
  try {
    const result = player.play?.();
    if (result instanceof Promise) result.catch(() => {});
  } catch {
    /* play() not yet on prototype */
  }
}
