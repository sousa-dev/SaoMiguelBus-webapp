import { describe, expect, it } from 'vitest';

import { buildKnownPlaces } from '@/lib/known-place';
import { foldStopName } from '@/lib/stop-match';

describe('buildKnownPlaces', () => {
  const known = buildKnownPlaces([{ name: 'Lagoa (Alminhas)' }, { name: 'Achadinha' }]);

  it('knows each stop and its village, whatever the case or accents', () => {
    for (const name of ['Lagoa (Alminhas)', 'lagoa', 'ACHADINHA']) expect(known.has(foldStopName(name))).toBe(true);
  });

  it('does not know a name still being typed', () => {
    for (const name of ['', 'lag', 'lagoal', 'achad']) expect(known.has(foldStopName(name))).toBe(false);
  });
});
