/**
 * Umami (self-hosted, cookieless) page-view + event analytics, session replays and heatmaps.
 *
 * Both scripts (`script.js` tracker + `recorder.js` replays/heatmaps) are injected by `syncUmami()`
 * only once the visitor has opted into the consent banner's "Analytics" purpose (the banner promises
 * analytics stay off until then), and are paused again if consent is later withdrawn.
 * Page views — including SPA route changes — are recorded automatically by the tracker.
 *
 * Replays/heatmaps are switched on and tuned (sample rates, mask level, max duration) in the Umami
 * website settings, not here. Input values are always masked; anything showing personal data
 * (account name/email, sign-in / checkout forms) carries `data-umami-block` so it is never recorded —
 * that selector is configured as the website's "block selector" in Umami.
 *
 * Custom events come from two places:
 *  - declarative `data-umami-event` attributes on links/buttons;
 *  - `mirrorToUmami()`, called from the first-party `track()` in `@/lib/analytics`, which forwards
 *    a curated allowlist of first-party events with low-cardinality, non-personal properties only.
 *
 * Never send personal data (emails, names, phone numbers, typed queries, other people's ids).
 */
import { getBaseDomain, getSiteUrl } from '@/lib/site';
import { SUBDOMAIN_TO_PATH } from '@/lib/seo-config';

export const UMAMI_SCRIPT_URL = 'https://umami.sousadev.com/script.js';
export const UMAMI_RECORDER_URL = 'https://umami.sousadev.com/recorder.js';

/** Public website id (not a secret). Override with VITE_UMAMI_WEBSITE_ID; set it to "off" to disable. */
const DEFAULT_WEBSITE_ID = '6db13c4c-b545-4c53-81dd-ec663fc82552';

const DISABLED_FLAG = 'umami.disabled';

type UmamiValue = string | number | boolean;
type UmamiData = Record<string, UmamiValue>;

interface UmamiTracker {
  track: (event: string, data?: UmamiData) => void;
  getSession?: () => { cache?: string; website?: string } | undefined;
}

declare global {
  interface Window {
    umami?: UmamiTracker;
  }
}

export function getUmamiWebsiteId(): string | null {
  const raw = (import.meta.env.VITE_UMAMI_WEBSITE_ID as string | undefined)?.trim();
  if (raw === 'off' || raw === 'none') return null;
  return raw || DEFAULT_WEBSITE_ID;
}

/**
 * Production hostnames that may report (Umami's `data-domains`): the canonical site host, the base
 * domain and its `www.`, and every module subdomain from the SEO config. Localhost, previews and staging are ignored by the tracker.
 * Override with a comma-separated VITE_UMAMI_DOMAINS.
 */
export function getUmamiDomains(): string[] {
  const override = (import.meta.env.VITE_UMAMI_DOMAINS as string | undefined)?.trim();
  if (override) {
    return override
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);
  }
  const base = getBaseDomain().replace(/^https?:\/\//, '');
  let siteHost: string | null;
  try {
    siteHost = new URL(getSiteUrl()).hostname;
  } catch {
    siteHost = null;
  }
  const hosts = [
    ...(siteHost ? [siteHost] : []),
    base,
    `www.${base}`,
    ...Object.keys(SUBDOMAIN_TO_PATH).map((sub) => `${sub}.${base}`),
  ];
  return [...new Set(hosts)];
}

function setDisabledFlag(disabled: boolean) {
  try {
    if (disabled) localStorage.setItem(DISABLED_FLAG, '1');
    else localStorage.removeItem(DISABLED_FLAG);
  } catch {
    /* storage blocked — the script simply won't be loaded without consent */
  }
}

let pausedGetSession: UmamiTracker['getSession'] | null = null;

/**
 * The recorder has no stop API; it only uploads while `window.umami.getSession()` yields a session
 * cache. Hiding that cache stops replay/heatmap uploads after consent is withdrawn mid-visit (the
 * tracker itself is stopped by the `umami.disabled` flag); restoring it resumes them.
 */
function pauseRecorder(paused: boolean) {
  const umami = typeof window !== 'undefined' ? window.umami : undefined;
  if (!umami) return;
  if (paused && !pausedGetSession) {
    pausedGetSession = umami.getSession ?? null;
    umami.getSession = () => undefined;
  } else if (!paused && pausedGetSession) {
    umami.getSession = pausedGetSession;
    pausedGetSession = null;
  }
}

function injectScript(src: string, kind: 'tracker' | 'recorder', websiteId: string) {
  const script = document.createElement('script');
  script.defer = true;
  script.src = src;
  script.dataset.umami = kind;
  script.dataset.websiteId = websiteId;
  if (kind === 'tracker') {
    script.dataset.domains = getUmamiDomains().join(',');
    // Guest checkout / password-reset style links can carry tokens in the query string.
    script.dataset.excludeSearch = 'true';
  }
  document.head.appendChild(script);
}

/** Loads tracker + recorder once (idempotent) when consent is given; pauses both when it's withdrawn. */
export function syncUmami(hasConsent: boolean): void {
  if (typeof document === 'undefined') return;
  const websiteId = getUmamiWebsiteId();
  if (!websiteId) return;
  const loaded = Boolean(document.querySelector('script[data-umami]'));

  if (!hasConsent) {
    // Only matters if the scripts were already loaded this page view: stop further sends.
    if (loaded) {
      setDisabledFlag(true);
      pauseRecorder(true);
    }
    return;
  }

  setDisabledFlag(false);
  pauseRecorder(false);
  if (loaded) return;

  injectScript(UMAMI_SCRIPT_URL, 'tracker', websiteId);
  // The recorder only reports from hosts the tracker accepts (it needs the tracker's session), and
  // fetches its on/off switch + sampling from the Umami website settings.
  if (isUmamiHost(window.location.hostname)) {
    injectScript(UMAMI_RECORDER_URL, 'recorder', websiteId);
  }
}

/** Whether this hostname is one of the production hosts allowed to report (see `getUmamiDomains`). */
export function isUmamiHost(hostname: string): boolean {
  return getUmamiDomains().includes(hostname);
}

/** Safe wrapper: no-op when the tracker is blocked, not loaded yet, or consent is missing. */
export function umamiTrack(event: string, data?: UmamiData): void {
  try {
    window.umami?.track(event, data);
  } catch {
    /* never let analytics break the app */
  }
}

type FirstPartyProps = Record<string, unknown>;

const str = (v: unknown): string | undefined =>
  typeof v === 'string' && v ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : undefined;

function compact(data: Record<string, UmamiValue | undefined>): UmamiData | undefined {
  const out: UmamiData = {};
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined && v !== '') out[k] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

const CONTACT_METHOD: Record<string, string> = { call: 'phone', whatsapp: 'whatsapp', email: 'email' };

/**
 * Maps a first-party `track(module, eventType, props)` call to an Umami event, or null when the
 * event isn't one of the curated conversions / core actions. Properties are re-picked explicitly
 * so nothing personal (stop names typed by users, emails, ids of other people) can leak through.
 */
export function mapToUmamiEvent(
  module: string,
  eventType: string,
  props: FirstPartyProps,
): { name: string; data?: UmamiData } | null {
  const key = `${module}:${eventType}`;
  switch (key) {
    // Core usage: journey planning + live maps.
    case 'transit:search':
      return {
        name: 'route-search',
        data: compact({ source: str(props.source), found: Number(props.results_count) > 0 }),
      };
    case 'minibus:search':
      return { name: 'minibus-search', data: compact({ found: Number(props.results_count) > 0 }) };
    case 'transit:live_entry_open':
      return { name: 'live-map-open', data: compact({ mode: 'bus', location: str(props.source) }) };
    case 'minibus:live_entry_open':
      return { name: 'live-map-open', data: compact({ mode: 'minibus', location: str(props.source) }) };
    case 'transit:vote':
      return { name: 'trip-vote', data: compact({ vote: str(props.direction) }) };
    case 'traffic:confirm':
      return { name: 'traffic-report-vote', data: compact({ vote: str(props.vote) }) };
    case 'trails:download':
      return { name: 'download', data: compact({ file: str(props.kind), location: 'trails' }) };

    // Accounts.
    case 'app:sign_in_open':
      return { name: 'sign-in-open', data: compact({ location: str(props.reason) }) };
    case 'app:sign_in_success':
      return props.mode === 'login'
        ? { name: 'login', data: { method: 'email' } }
        : { name: 'signup-completed', data: { method: 'email' } };
    case 'app:sign_in_error':
      return {
        name: 'error-shown',
        data: compact({ flow: props.mode === 'login' ? 'login' : 'signup', code: str(props.code) }),
      };
    case 'app:sign_out':
      return { name: 'logout' };

    // Premium / billing funnel.
    case 'billing:paywall_open':
      return { name: 'paywall-open', data: compact({ location: str(props.source) }) };
    case 'billing:purchase_start':
      return {
        name: 'checkout-started',
        data: compact({ plan: str(props.package_id), trial: Boolean(props.trial), location: str(props.source) }),
      };
    case 'billing:purchase_success':
      return {
        name: 'purchase-completed',
        data: compact({ plan: str(props.package_id), trial: Boolean(props.trial), location: str(props.source) }),
      };
    case 'billing:purchase_cancel':
      return { name: 'checkout-cancelled', data: compact({ plan: str(props.package_id) }) };
    case 'billing:purchase_error':
      return {
        name: 'error-shown',
        data: compact({ flow: 'purchase', plan: str(props.package_id), code: str(props.code) }),
      };

    // Partner conversions (outbound bookings / contacts).
    case 'tours:book_click':
      return { name: 'tour-book-click', data: compact({ product: str(props.tour_code) }) };
    case 'hop_on_off:book_click':
      return { name: 'hop-on-off-book-click', data: compact({ location: str(props.source) }) };
    case 'marketplace:engage': {
      const action = str(props.action) ?? '';
      if (CONTACT_METHOD[action]) {
        return { name: 'contact-click', data: { method: CONTACT_METHOD[action], location: 'marketplace' } };
      }
      if (action === 'website') return { name: 'outbound-click', data: { target: 'provider-website', location: 'marketplace' } };
      return null;
    }
    default:
      return null;
  }
}

/** Forwards an allowlisted first-party event to Umami (see `mapToUmamiEvent`). */
export function mirrorToUmami(module: string, eventType: string, props: FirstPartyProps): void {
  const mapped = mapToUmamiEvent(module, eventType, props);
  if (mapped) umamiTrack(mapped.name, mapped.data);
}
