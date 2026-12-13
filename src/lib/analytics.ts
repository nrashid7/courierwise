// Lightweight event-tracking abstraction.
//
// Provider wiring is opt-in through environment variables so no analytics
// script loads unless a provider is actually configured:
//
//   VITE_PLAUSIBLE_DOMAIN  e.g. "courierwise.app"
//   VITE_GA4_ID            e.g. "G-XXXXXXX"
//
// With none set, tracking stays a safe no-op (dev-only console logging).

export type TrackedEvent =
  | "compare_submitted"
  | "results_viewed"
  | "rate_report_submitted"
  | "bulk_quote_generated"
  | "bulk_whatsapp_copied";

type Env = Record<string, string | undefined>;

type AnalyticsWindow = Window & {
  plausible?: ((...args: unknown[]) => void) & { q?: unknown[][] };
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  posthog?: { capture?: (event: string, props?: Record<string, unknown>) => void };
};

type ImportMetaWithEnv = ImportMeta & {
  env?: Env & { DEV?: boolean };
};

const env: Env =
  typeof import.meta !== "undefined"
    ? ((import.meta as ImportMetaWithEnv).env ?? {})
    : {};

const DEBUG = (env as Env & { DEV?: boolean }).DEV === true;

const PLAUSIBLE_DOMAIN = env.VITE_PLAUSIBLE_DOMAIN;
const GA4_ID = env.VITE_GA4_ID;

let initialised = false;

function loadScript(src: string, attrs: Record<string, string> = {}) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const el = document.createElement("script");
  el.src = src;
  el.defer = true;
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  document.head.appendChild(el);
}

/** Loads whichever provider is configured. Safe to call repeatedly. */
export function initAnalytics() {
  if (typeof window === "undefined" || initialised) return;
  initialised = true;
  try {
    const analyticsWindow = window as AnalyticsWindow;
    if (PLAUSIBLE_DOMAIN) {
      loadScript("https://plausible.io/js/script.js", {
        "data-domain": PLAUSIBLE_DOMAIN,
      });
      analyticsWindow.plausible =
        analyticsWindow.plausible ||
        function (...args: unknown[]) {
          (analyticsWindow.plausible!.q = analyticsWindow.plausible!.q || []).push(args);
        };
    }

    if (GA4_ID) {
      loadScript(`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`);
      analyticsWindow.dataLayer = analyticsWindow.dataLayer || [];
      const gtag = function (...args: unknown[]) {
        analyticsWindow.dataLayer!.push(args);
      };
      analyticsWindow.gtag = analyticsWindow.gtag || gtag;
      analyticsWindow.gtag("js", new Date());
      analyticsWindow.gtag("config", GA4_ID);
    }
  } catch {
    // Never let analytics break the app.
  }
}

export function trackEvent(
  event: TrackedEvent,
  props?: Record<string, unknown>,
) {
  if (typeof window === "undefined") return;
  try {
    initAnalytics();

    if (DEBUG) {
      // eslint-disable-next-line no-console
      console.log(`[analytics] ${event}`, props ?? {});
    }

    const analyticsWindow = window as AnalyticsWindow;
    analyticsWindow.plausible?.(event, { props });
    analyticsWindow.posthog?.capture?.(event, props);
    analyticsWindow.gtag?.("event", event, props);
  } catch {
    // Never let analytics break the app.
  }
}
