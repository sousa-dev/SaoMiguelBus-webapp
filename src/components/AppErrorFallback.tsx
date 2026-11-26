import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { isRouteErrorResponse, useRouteError } from 'react-router-dom';

import { captureException } from '@/lib/aissue';

/** Full-page message shown after a render error, with a reload button. */
export function AppErrorFallback() {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-lg font-semibold">{t('appErrorTitle')}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-full bg-primary px-5 py-2 text-sm font-semibold text-on-primary"
      >
        {t('appErrorReload')}
      </button>
    </div>
  );
}

/**
 * The router's `errorElement`. React Router catches render and loader errors itself, so they never
 * reach the outer `AIssueErrorBoundary`: report them to AIssue here (4xx route responses excepted).
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  useEffect(() => {
    if (isRouteErrorResponse(error) && error.status < 500) return;
    captureException(error, { extra: { source: 'react-router' } });
  }, [error]);
  return <AppErrorFallback />;
}
