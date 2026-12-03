// Analytics for the public site.
//
// Two destinations receive the same events:
// - Replit Analytics (Umami). The tracker script is injected by the
//   hosting platform into the published HTML, so it only exists on the
//   live site and only after analytics is enabled in Publishing settings.
//   It records page views on its own; we only send custom events.
// - Google Analytics 4, loaded by `initAnalytics` when a measurement id
//   is configured for a production build.
//
// Every call is a silent no-op when a destination is missing, and errors
// are swallowed: analytics must never break the page.

export type AnalyticsData = Record<string, string | number | boolean>;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    umami?: {
      track(name: string, data?: AnalyticsData): void;
    };
  }
}

const MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined;

const isGaEnabled = !import.meta.env.DEV && !!MEASUREMENT_ID;

export function initAnalytics(): void {
  if (!isGaEnabled) return;

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${MEASUREMENT_ID}`;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function (...args: unknown[]) {
    window.dataLayer!.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", MEASUREMENT_ID, { send_page_view: false });
}

export function trackPageView(path: string): void {
  if (!isGaEnabled) return;
  try {
    window.gtag?.("event", "page_view", {
      page_path: path,
      page_location: window.location.href,
    });
  } catch {
    // Analytics must never break the app.
  }
}

/**
 * Send one custom event to every configured analytics destination.
 * Event names are snake_case; properties are flat and must never carry
 * personal data or free-form visitor input.
 */
export function trackEvent(name: string, data?: AnalyticsData): void {
  if (typeof window === "undefined") return;

  try {
    window.umami?.track(name, data);
  } catch {
    // Analytics must never break the app.
  }

  if (!isGaEnabled) return;
  try {
    window.gtag?.("event", name, data ?? {});
  } catch {
    // Analytics must never break the app.
  }
}

// ---------------------------------------------------------------------------
// Declarative click tracking
//
// Links and buttons opt in with data attributes instead of onClick
// handlers, which keeps server-rendered markup identical to the client
// and works for both wouter <Link>s and plain anchors:
//
//   <a data-track="contact_cta_clicked" data-track-location="hero">
//
// Every `data-track-<key>` attribute becomes a property (`<key>` with
// dashes turned into underscores). Values stay strings.
// ---------------------------------------------------------------------------

const TRACK_ATTR = "data-track";
const TRACK_PROP_PREFIX = "data-track-";

export function readTrackedClick(
  element: Element,
): { name: string; data: AnalyticsData } | null {
  const name = element.getAttribute(TRACK_ATTR);
  if (!name) return null;
  const data: AnalyticsData = {};
  for (const attr of Array.from(element.attributes)) {
    if (!attr.name.startsWith(TRACK_PROP_PREFIX)) continue;
    const key = attr.name.slice(TRACK_PROP_PREFIX.length).replace(/-/g, "_");
    if (key) data[key] = attr.value;
  }
  return { name, data };
}

let clickTrackingInstalled = false;

export function installClickTracking(): void {
  if (typeof document === "undefined" || clickTrackingInstalled) return;
  clickTrackingInstalled = true;
  document.addEventListener(
    "click",
    (event) => {
      try {
        const target = event.target;
        if (!(target instanceof Element)) return;
        const tracked = target.closest(`[${TRACK_ATTR}]`);
        if (!tracked) return;
        const parsed = readTrackedClick(tracked);
        if (parsed) trackEvent(parsed.name, parsed.data);
      } catch {
        // Analytics must never break the app.
      }
    },
    { capture: true },
  );
}

/** Map a social profile's icon/name to a short, stable network label. */
export function socialNetwork(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}
