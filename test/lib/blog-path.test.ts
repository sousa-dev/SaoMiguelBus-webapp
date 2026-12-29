import { describe, expect, it } from 'vitest';

import { blogPathFor, timetablesPathFor } from '@/lib/seo-config';

describe('blogPathFor', () => {
  it('is the Portuguese blog for Portuguese, also before the language is known', () => {
    for (const language of ['pt', 'pt-PT', undefined]) expect(blogPathFor(language)).toBe('/blog');
  });

  it('is the English blog for every other interface language', () => {
    for (const language of ['en', 'de', 'zh']) expect(blogPathFor(language)).toBe('/en/blog');
  });
});

describe('timetablesPathFor', () => {
  it('is Portuguese for Portuguese and English for every other language', () => {
    for (const language of ['pt', 'pt-PT', undefined]) expect(timetablesPathFor(language)).toBe('/horarios');
    for (const language of ['en', 'de', 'zh']) expect(timetablesPathFor(language)).toBe('/en/bus');
  });
});
