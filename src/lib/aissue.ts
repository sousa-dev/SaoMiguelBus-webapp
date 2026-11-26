/**
 * AIssue (https://aissue.dev) error monitoring — domain "São Miguel Bus Webapp".
 *
 * `initErrorMonitoring()` runs once in `main.tsx` before the first render. It reports uncaught errors
 * and unhandled promise rejections by itself; React render errors reach it through
 * `AIssueErrorBoundary` (around the router, in `main.tsx`) and `RouteErrorBoundary` (the router's
 * own error element, which would otherwise swallow them).
 *
 * Reporting is on in production builds only. The SDK never sends cookies, auth headers, input
 * values or request bodies, and filters sensitive-looking query parameters.
 */
import { captureException, init } from 'aissue/react';

/** Public DSN (not a secret: it can only send errors to this domain). Override with VITE_AISSUE_DSN; "off" disables. */
const DEFAULT_DSN = 'https://2faff83886a14950a8e4beb7c4cad450@aissue.dev/17';

export function getAIssueDsn(): string | null {
  const raw = (import.meta.env.VITE_AISSUE_DSN as string | undefined)?.trim();
  if (raw === 'off' || raw === 'none') return null;
  return raw || DEFAULT_DSN;
}

export function initErrorMonitoring(): void {
  const dsn = getAIssueDsn();
  if (!dsn) return;
  const env = import.meta.env;
  init({
    dsn,
    enabled: env.PROD,
    environment: (env.VITE_AISSUE_ENVIRONMENT as string | undefined)?.trim() || env.MODE,
    // Ideally the deployed git commit SHA (VITE_AISSUE_RELEASE), so analyses read the exact code.
    release:
      (env.VITE_AISSUE_RELEASE as string | undefined)?.trim() ||
      (env.VITE_APP_VERSION as string | undefined) ||
      undefined,
    // Browser noise with no actionable stack: cross-origin script errors (ads, third-party tags)
    // and the benign ResizeObserver loop warning.
    ignoreErrors: [/^Script error\.?$/, 'ResizeObserver loop'],
  });
}

export { captureException };
