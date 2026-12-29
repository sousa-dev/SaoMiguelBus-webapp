import { MapPinOff, Route as RouteIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { track } from '@/lib/analytics';
import type { StopNameSuggestions } from '@/lib/types';

const SIDES = ['origin', 'destination'] as const;

/**
 * Shown instead of "no routes" when a typed name matched no stop.
 *
 * Tapping a name runs the search with that side replaced and the other left as
 * typed, so a rider who misspelt both fixes them one at a time.
 */
export function DidYouMean({
  origin,
  destination,
  suggestions,
  onPick,
  onDirections,
}: {
  origin: string;
  destination: string;
  suggestions: StopNameSuggestions;
  onPick: (origin: string, destination: string) => void;
  onDirections: () => void;
}) {
  const { t } = useTranslation();
  const typed = { origin, destination };

  useEffect(() => {
    track('transit', 'did_you_mean_impression', { origin, destination });
  }, [origin, destination]);

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5">
      {SIDES.map((side) => {
        const names = suggestions[side];
        if (!names?.length) return null;
        return (
          <div key={side}>
            <h3 className="flex items-center gap-2 font-bold text-content">
              <MapPinOff size={18} className="shrink-0 text-muted" />
              <span className="min-w-0 break-words">
                {t('didYouMeanTitle', { name: typed[side].trim(), interpolation: { escapeValue: false } })}
              </span>
            </h3>
            <p className="mt-2 text-sm text-muted">{t('didYouMeanLabel')}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {names.map((name) => (
                <Button
                  key={name}
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    track('transit', 'did_you_mean_click', { side, typed: typed[side], picked: name });
                    if (side === 'origin') onPick(name, destination);
                    else onPick(origin, name);
                  }}
                >
                  {name}
                </Button>
              ))}
            </div>
          </div>
        );
      })}
      <div>
        <Button variant="ghost" size="sm" icon={RouteIcon} onClick={onDirections}>
          {t('tryDirectionsButton')}
        </Button>
      </div>
    </div>
  );
}
