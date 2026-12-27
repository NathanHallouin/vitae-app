/**
 * Les noms de fichier que le site prend déjà.
 * `bun test`
 */

import { describe, expect, test } from 'bun:test';
import { getRecipeSlugs } from './index';
import { refuserSlugReserve, SLUGS_RESERVES } from './slugs';

describe('les slugs réservés', () => {
  test('« courses » est pris par la liste de courses', () => {
    expect(SLUGS_RESERVES).toContain('courses');
    expect(() => refuserSlugReserve('courses')).toThrow(/liste de courses/);
  });

  test('un slug ordinaire passe', () => {
    expect(() => refuserSlugReserve('chili-con-carne')).not.toThrow();
    expect(() => refuserSlugReserve('courses-de-printemps')).not.toThrow();
  });

  test('aucune recette du catalogue n’en porte un', () => {
    expect(getRecipeSlugs().filter((s) => SLUGS_RESERVES.includes(s))).toEqual([]);
  });
});
