/// <reference types="bun-types/test" />
import { describe, expect, test } from 'bun:test';
import { SITE_NAME, SITE_URL } from '@vitae/core/site';
import { metadonnees } from './metadonnees';

const PAGE = { title: 'Un titre', description: 'Une phrase.', canonical: `${SITE_URL}/page` };

describe('metadonnees', () => {
  test('la canonique est aussi l’adresse partagée', () => {
    const m = metadonnees(PAGE);
    expect(m.title).toBe('Un titre');
    expect(m.description).toBe('Une phrase.');
    expect(m.alternates?.canonical).toBe(`${SITE_URL}/page`);
    expect(m.openGraph).toMatchObject({
      title: 'Un titre',
      description: 'Une phrase.',
      url: `${SITE_URL}/page`,
      siteName: SITE_NAME,
      locale: 'fr_FR',
      type: 'website',
    });
  });

  test('sans image, la carte de marque ; avec, la sienne', () => {
    const dimensions = { width: 1200, height: 630 };
    expect(metadonnees(PAGE).openGraph?.images).toEqual({
      url: `${SITE_URL}/og.png`,
      ...dimensions,
    });
    expect(metadonnees({ ...PAGE, image: 'https://x/y.png' }).openGraph?.images).toEqual({
      url: 'https://x/y.png',
      ...dimensions,
    });
  });

  test('une page n’est tenue hors des index que si elle le demande', () => {
    expect(metadonnees(PAGE).robots).toBeUndefined();
    expect(metadonnees({ ...PAGE, noindex: true }).robots).toBe('noindex, follow');
  });
});
