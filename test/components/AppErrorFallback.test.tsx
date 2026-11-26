// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

import { flush, mount, type Mounted } from '../helpers/react';

const captureException = vi.fn();
vi.mock('@/lib/aissue', () => ({ captureException }));

const { RouteErrorBoundary } = await import('@/components/AppErrorFallback');
await import('@/lib/i18n');

function Boom(): never {
  throw new Error('route render failed');
}

let mounted: Mounted | null = null;
beforeEach(() => {
  captureException.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(async () => {
  await mounted?.unmount();
  mounted = null;
  vi.restoreAllMocks();
});

async function render(initialPath: string) {
  const router = createMemoryRouter(
    [{ path: '/', element: <Boom />, errorElement: <RouteErrorBoundary /> }],
    { initialEntries: [initialPath] },
  );
  mounted = await mount(<RouterProvider router={router} />);
  await flush();
  return mounted.container;
}

describe('RouteErrorBoundary', () => {
  it('reports route render errors to AIssue and shows the fallback', async () => {
    const container = await render('/');
    expect(captureException).toHaveBeenCalledTimes(1);
    expect((captureException.mock.calls[0][0] as Error).message).toBe('route render failed');
    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.querySelector('button')).not.toBeNull();
  });

  it('does not report 404 route responses', async () => {
    await render('/does-not-exist');
    expect(captureException).not.toHaveBeenCalled();
  });
});
