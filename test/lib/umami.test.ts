// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getUmamiDomains, isUmamiHost, mapToUmamiEvent, mirrorToUmami, syncUmami } from '@/lib/umami';

describe('mapToUmamiEvent', () => {
  it('maps a route search without forwarding stop names', () => {
    const mapped = mapToUmamiEvent('transit', 'search', {
      origin: 'Ponta Delgada',
      destination: 'Furnas',
      results_count: 3,
      source: 'search',
    });
    expect(mapped).toEqual({ name: 'route-search', data: { source: 'search', found: true } });
  });

  it('splits sign-in success into login vs signup-completed', () => {
    expect(mapToUmamiEvent('app', 'sign_in_success', { mode: 'login' })?.name).toBe('login');
    expect(mapToUmamiEvent('app', 'sign_in_success', { mode: 'register' })?.name).toBe('signup-completed');
  });

  it('maps marketplace contacts to contact-click with a method only', () => {
    expect(mapToUmamiEvent('marketplace', 'engage', { action: 'call', provider_id: 42 })).toEqual({
      name: 'contact-click',
      data: { method: 'phone', location: 'marketplace' },
    });
    expect(mapToUmamiEvent('marketplace', 'engage', { action: 'review', provider_id: 42 })).toBeNull();
  });

  it('ignores events outside the allowlist', () => {
    expect(mapToUmamiEvent('news', 'search', { query: 'something typed' })).toBeNull();
  });
});

describe('umami runtime', () => {
  afterEach(() => {
    document.querySelectorAll('script[data-umami]').forEach((s) => s.remove());
    delete window.umami;
    localStorage.clear();
  });

  it('only injects the tracker once consent is given, and only once', () => {
    syncUmami(false);
    expect(document.querySelectorAll('script[data-umami]')).toHaveLength(0);
    syncUmami(true);
    syncUmami(true);
    const scripts = document.querySelectorAll<HTMLScriptElement>('script[data-umami]');
    expect(scripts).toHaveLength(1);
    expect(scripts[0].src).toBe('https://umami.sousadev.com/script.js');
    expect(scripts[0].dataset.websiteId).toBeTruthy();
    expect(scripts[0].dataset.domains).toContain('saomiguelbus.com');
  });

  it('pauses an already-loaded tracker and recorder when consent is withdrawn', () => {
    const getSession = () => ({ cache: 'abc', website: 'w' });
    window.umami = { track: vi.fn(), getSession };
    syncUmami(true);
    syncUmami(false);
    expect(localStorage.getItem('umami.disabled')).toBe('1');
    // The recorder only uploads while getSession() yields a cache.
    expect(window.umami.getSession?.()?.cache).toBeUndefined();
    syncUmami(true);
    expect(localStorage.getItem('umami.disabled')).toBeNull();
    expect(window.umami.getSession?.()?.cache).toBe('abc');
  });

  it('skips the heavy replay recorder on non-production hosts', () => {
    syncUmami(true);
    expect(document.querySelectorAll('script[data-umami="tracker"]')).toHaveLength(1);
    expect(document.querySelectorAll('script[data-umami="recorder"]')).toHaveLength(0);
    expect(isUmamiHost('localhost')).toBe(false);
    expect(isUmamiHost('saomiguelbus.com')).toBe(true);
  });

  it('mirrors allowlisted events to window.umami', () => {
    const trackSpy = vi.fn();
    window.umami = { track: trackSpy };
    mirrorToUmami('billing', 'purchase_success', { package_id: '$rc_annual', trial: false, source: 'settings' });
    mirrorToUmami('news', 'open', { article_id: 1 });
    expect(trackSpy).toHaveBeenCalledTimes(1);
    expect(trackSpy).toHaveBeenCalledWith('purchase-completed', {
      plan: '$rc_annual',
      trial: false,
      location: 'settings',
    });
  });

  it('lists production hosts including module subdomains', () => {
    const domains = getUmamiDomains();
    expect(domains).toContain('www.saomiguelbus.com');
    expect(domains).toContain('radares.saomiguelbus.com');
    expect(new Set(domains).size).toBe(domains.length);
  });
});
