// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const track = vi.hoisted(() => vi.fn());
vi.mock('@/lib/analytics', () => ({ track }));

const searches = vi.hoisted(() => [] as string[]);
const api = vi.hoisted(() => ({
  fetchBootstrap: vi.fn(async () => ({ island: { enabledModules: ['transit'] }, holidays: [] })),
  fetchStops: vi.fn(async () => [
    { id: 1, name: 'Lagoa (Alminhas)' },
    { id: 2, name: 'Lagoa (Santa Cruz)' },
    { id: 3, name: 'Ponta Delgada (Marina)' },
  ]),
  searchTransitJourneys: vi.fn(async ({ origin, destination }: { origin: string; destination: string }) => {
    searches.push(`${origin} > ${destination}`);
    return {
      journeys: [],
      maxTransfers: 1,
      ...(origin === 'lagoal' ? { suggestions: { origin: ['Lagoa', 'Furnas (Lagoa)'] } } : {}),
    };
  }),
  fetchAd: vi.fn(async () => null),
  fetchEntitlement: vi.fn(async () => ({ tier: 'free' })),
}));
vi.mock('@/lib/api', () => api);

import { setPremiumForTests } from '@/features/premium/usePremium';
import { TransitPage } from '@/features/transit/TransitPage';
import i18n from '@/lib/i18n';
import { mount, type Mounted } from '../../helpers/react';

await i18n.changeLanguage('en');

let mounted: Mounted;

async function until(ready: () => boolean) {
  for (let i = 0; i < 200 && !ready(); i++) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
  }
  expect(ready()).toBe(true);
}

/** Long enough for a search to start if one was going to. */
async function settle() {
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 60)); });
}

async function open(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  mounted = await mount(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}><TransitPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

async function type(index: number, value: string) {
  const input = mounted.container.querySelectorAll<HTMLInputElement>('input[role="combobox"]')[index];
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const button = (label: string) =>
  [...mounted.container.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
const text = () => mounted.container.textContent ?? '';

beforeEach(() => {
  localStorage.clear();
  searches.length = 0;
  track.mockClear();
  setPremiumForTests({
    tier: 'premium', source: 'revenuecat', status: 'active', currentPeriodEnd: null, features: [], manageVia: 'web',
  });
});
afterEach(async () => { await mounted.unmount(); });

describe('a name the API does not recognise', () => {
  it('offers close names instead of saying there is no route, and searches the one tapped', async () => {
    await open('/transit?origin=lagoal&destination=Furnas');
    await until(() => Boolean(button('Lagoa')));

    expect(text()).toContain('We could not find “lagoal”');
    expect(text()).toContain('Did you mean:');
    expect(text()).not.toContain(i18n.t('noRoutesMessage', { origin: 'lagoal', destination: 'Furnas' }));
    expect(track).toHaveBeenCalledWith('transit', 'did_you_mean_impression', { origin: 'lagoal', destination: 'Furnas' });

    await act(async () => { button('Lagoa')!.click(); });
    await until(() => searches.includes('Lagoa > Furnas'));
    expect(track).toHaveBeenCalledWith('transit', 'did_you_mean_click', { side: 'origin', typed: 'lagoal', picked: 'Lagoa' });
  });

  it('keeps the ordinary message when both places are real', async () => {
    await open('/transit?origin=Lagoa&destination=Furnas');
    await until(() => text().includes(i18n.t('noRoutesMessage', { origin: 'Lagoa', destination: 'Furnas' })));
    expect(text()).not.toContain('Did you mean');
  });
});

describe('editing a stop after a search', () => {
  it('does not search half-typed names, and does search a complete one', async () => {
    await open('/transit?origin=Lagoa&destination=Furnas');
    await until(() => searches.length === 1);
    await until(() => api.fetchStops.mock.results.length > 0);
    await settle();

    for (const partial of ['P', 'Po', 'Ponta Del']) await type(0, partial);
    await settle();
    expect(searches).toEqual(['Lagoa > Furnas']);

    await type(0, 'Ponta Delgada (Marina)');
    await act(async () => { button(i18n.t('searchButton'))!.click(); });
    await until(() => searches.includes('Ponta Delgada (Marina) > Furnas'));
  });
});
