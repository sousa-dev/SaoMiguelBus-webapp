// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

import { PremiumGateDialogHost } from '@/features/premium/components/PremiumGateDialogHost';
import { openPremiumGateDialog, usePremiumGateDialogStore } from '@/features/premium/lib/premium-gate-dialog-store';
import { track } from '@/lib/analytics';
import { mount, type Mounted } from '../../helpers/react';

const i18n = (await import('@/lib/i18n')).default;
await i18n.changeLanguage('en');

let mounted: Mounted | null = null;

function dialog(): HTMLElement | null {
  return document.body.querySelector('[role="dialog"]');
}

beforeEach(() => {
  vi.mocked(track).mockClear();
  usePremiumGateDialogStore.getState().close();
});

afterEach(async () => {
  await mounted?.unmount();
  mounted = null;
  document.body.style.overflow = '';
});

describe('PremiumGateDialogHost', () => {
  it('renders nothing until a gate opens it', async () => {
    mounted = await mount(<PremiumGateDialogHost />);
    expect(dialog()).toBeNull();
  });

  it('shows the feature copy and badge, and Continue hands over to the paywall', async () => {
    const onContinue = vi.fn();
    mounted = await mount(<PremiumGateDialogHost />);
    await act(async () => {
      openPremiumGateDialog({ feature: 'pin', source: 'track_pin', onContinue });
    });
    const el = dialog()!;
    expect(el).not.toBeNull();
    expect(el.textContent).toContain('Pin this route');
    expect(el.textContent).toContain('Premium feature');
    const buttons = Array.from(el.querySelectorAll('button'));
    // Continue stays first in DOM order (the primary action); the close button follows it.
    expect(buttons[0].textContent).toBe('Continue');
    expect(buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual(['Continue', 'Close']);
    expect(track).toHaveBeenCalledWith('premium', 'gate_explainer_open', { feature: 'pin', source: 'track_pin' });

    await act(async () => {
      buttons[0].click();
    });
    expect(dialog()).toBeNull();
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('premium', 'gate_explainer_continue', { feature: 'pin', source: 'track_pin' });
  });

  it.each([
    ['the close button', () => (dialog()!.querySelector('button[aria-label="Close"]') as HTMLElement).click()],
    ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))],
    ['the backdrop', () => (document.body.querySelector('[data-dialog-backdrop]') as HTMLElement).click()],
  ])('backs out through %s without opening the paywall', async (_name, dismiss) => {
    const onContinue = vi.fn();
    mounted = await mount(<PremiumGateDialogHost />);
    await act(async () => {
      openPremiumGateDialog({ feature: 'track', source: 'track_start', onContinue });
    });
    expect(dialog()).not.toBeNull();

    await act(async () => {
      dismiss();
    });
    expect(dialog()).toBeNull();
    expect(onContinue).not.toHaveBeenCalled();
    expect(track).toHaveBeenCalledWith('premium', 'gate_explainer_dismiss', { feature: 'track', source: 'track_start' });
    expect(track).not.toHaveBeenCalledWith('premium', 'gate_explainer_continue', expect.anything());
  });
});
