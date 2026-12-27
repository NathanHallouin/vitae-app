/**
 * La page de confidentialité dit ce que l'application fait — pas ce qu'elle faisait.
 *
 * Ce texte est le seul du dépôt qui engage : il est publié, et les fiches des magasins le citent.
 * Il a pourtant survécu au retrait de ce qu'il décrivait — les liens vers des sites de cuisine
 * sont partis, la phrase qui les annonçait est restée. Ces tests tiennent les deux bouts.
 *
 * `bun test`
 */

import { describe, expect, test } from 'bun:test';
import { CONFIDENTIALITE, CONFIDENTIALITE_MAJ } from './legal';

const texte = CONFIDENTIALITE.flatMap((s) => [s.titre, ...s.paragraphes]).join('\n');

describe('la page de confidentialité', () => {
  test('n’annonce plus de liens vers des sites de cuisine', () => {
    expect(texte).not.toMatch(/sites? de cuisine/i);
    expect(texte).not.toMatch(/sites? (visité|extérieur)/i);
  });

  test('dit ce qui sort de l’application : ce que l’utilisateur partage lui-même', () => {
    const sortie = CONFIDENTIALITE.find((s) => s.titre === 'Ce qui sort de l’application');
    const paragraphes = sortie?.paragraphes.join(' ') ?? '';
    expect(paragraphes).toContain('sauvegarde');
    expect(paragraphes).toContain('liste de courses');
  });

  test('porte la date de sa dernière révision', () => {
    expect(CONFIDENTIALITE_MAJ >= '2026-12-27').toBe(true);
  });
});
