import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { AIssueErrorBoundary } from 'aissue/react';

import '@/lib/i18n';
import './index.css';
import App from '@/App';
import { AppErrorFallback } from '@/components/AppErrorFallback';
import { initErrorMonitoring } from '@/lib/aissue';
import { queryClient } from '@/lib/queryClient';

initErrorMonitoring();

createRoot(document.getElementById('root')!).render(
  <AIssueErrorBoundary fallback={<AppErrorFallback />}>
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>
  </AIssueErrorBoundary>,
);
