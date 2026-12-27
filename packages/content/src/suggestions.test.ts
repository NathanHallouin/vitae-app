/**
 * Le catalogue de recettes couvre-t-il encore une journée entière ?
 *
 * Ce test ne porte pas sur le moteur de suggestions — celui-là est couvert dans `packages/core`,
 * sur un catalogue d'essai — mais sur le contenu publié. Il répond à une seule question : avec les
 * recettes qu'on a, chaque profil et chaque filtre trouvent-ils de quoi remplir trois repas ?
 *
 * La question compte davantage depuis que plus rien ne comble. Le moteur complétait autrefois par
 * des liens de recherche vers des sites de cuisine ; un trou dans le catalogue ne se voyait donc
 * pas. Aujourd'hui il donne un repas sans proposition.
 *
 * Il vit ici parce que `packages/content` peut importer `@vitae/core`, l'inverse fermerait le
 * cycle. Il échouera le jour où l'on retirera une recette sans regarder ce que ça découvre.
 *
 * `bun test`
 */

import { describe, expect, test } from 'bun:test';
import { computeMetrics, type Metrics } from '@vitae/core/calc';
import type { GoalKey } from '@vitae/core/constants';
import { buildRecipeSuggestions, EXCLUSIONS, type Exclusion } from '@vitae/core/recipes';
import { platsMaison } from './index';

const MAISON = platsMaison();

const PROFILS = [
  { nom: 'homme actif', sexe: 'homme' as const, age: '34', taille: '178', poids: '86' },
  { nom: 'femme menue', sexe: 'femme' as const, age: '28', taille: '165', poids: '58' },
  { nom: 'homme corpulent', sexe: 'homme' as const, age: '55', taille: '170', poids: '95' },
];

const GOALS: GoalKey[] = ['seche', 'recomp', 'masse', 'maintien'];
const NIVEAUX = [
  { daily: 0, sessions: 0 },
  { daily: 1, sessions: 2 },
  { daily: 3, sessions: 4 },
];

function pourChaqueProfil(fn: (m: Metrics, goal: GoalKey, nom: string) => void) {
  for (const p of PROFILS) {
    for (const { daily, sessions } of NIVEAUX) {
      for (const goal of GOALS) {
        const m = computeMetrics({ ...p, daily, sessions, goal });
        if (!m) throw new Error('métriques attendues');
        fn(m, goal, `${p.nom} / act ${daily}-${sessions} / ${goal}`);
      }
    }
  }
}

/** Les repas qui n'ont pas leurs deux propositions, en clair : « homme actif / … · Dîner (1) ». */
function repasIncomplets(excluded: Exclusion[] = []): string[] {
  const incomplets: string[] = [];
  pourChaqueProfil((m, goal, nom) => {
    for (const repas of buildRecipeSuggestions(m, goal, MAISON, { excluded })) {
      if (repas.recipes.length < 2) {
        incomplets.push(`${nom} · ${repas.name} (${repas.recipes.length})`);
      }
    }
  });
  return incomplets;
}

describe('couverture du catalogue', () => {
  test('les bases couvrent une journée entière', () => {
    const matin = new Set(MAISON.filter((r) => r.slot === 'matin').map((r) => r.base));
    const plat = new Set(MAISON.filter((r) => r.slot === 'plat').map((r) => r.base));

    // Deux propositions au petit-déjeuner, quatre entre midi et soir, jamais deux fois le même
    // ingrédient dominant : c'est le minimum pour ne dépendre d'aucun site extérieur.
    expect(matin.size).toBeGreaterThanOrEqual(2);
    expect(plat.size).toBeGreaterThanOrEqual(4);
  });

  test('assez de recettes tiennent le plancher de densité protéique', () => {
    // En déficit, le moteur écarte tout ce qui descend sous 7 g de protéines pour 100 kcal. Une
    // couverture qui ne tiendrait qu'en maintien ne servirait pas les deux objectifs les plus
    // demandés.
    const dense = (r: (typeof MAISON)[number]) => r.prot / r.kcal >= 0.07;
    const matin = new Set(MAISON.filter((r) => r.slot === 'matin' && dense(r)).map((r) => r.base));
    const plat = new Set(MAISON.filter((r) => r.slot === 'plat' && dense(r)).map((r) => r.base));

    expect(matin.size).toBeGreaterThanOrEqual(2);
    expect(plat.size).toBeGreaterThanOrEqual(4);
  });

  test('sans filtre, chaque repas de chaque profil a ses deux propositions', () => {
    expect(repasIncomplets()).toEqual([]);
  });

  test('sous chaque filtre d’ingrédients, chaque repas garde ses deux propositions', () => {
    for (const { key } of EXCLUSIONS) {
      expect(`${key} → ${repasIncomplets([key]).join(', ')}`).toBe(`${key} → `);
    }
  });

  test('végétarien et sans œufs, la journée reste complète', () => {
    // La combinaison la plus étroite que le catalogue couvre en entier : c'est pour elle que les
    // dernières recettes au soja ont été écrites.
    expect(repasIncomplets(['poisson', 'porc', 'oeufs', 'vegetarien'])).toEqual([]);
  });

  test('sans laitages ni œufs, le petit-déjeuner n’a aucune proposition — et c’est su', () => {
    /**
     * Un trou assumé, consigné ici pour qu'il ne passe pas pour une couverture.
     *
     * Le catalogue compte quatre petits-déjeuners sans laitage, et tous reposent sur l'œuf. Qui
     * coche les deux filtres voit donc, au petit-déjeuner, la phrase « Aucune de nos recettes ne
     * passe vos filtres pour ce repas » — plus rien ne comble depuis que les liens vers les sites
     * de cuisine sont partis.
     *
     * **Ce test doit être retourné** le jour où une recette comble le trou : il échouera alors, et
     * c'est le signal pour exiger deux propositions ici comme ailleurs.
     */
    const matin = MAISON.filter(
      (r) => r.slot === 'matin' && !r.contient.includes('laitier') && !r.contient.includes('oeufs'),
    );
    expect(matin).toEqual([]);

    // Le trou est bien celui-là, et lui seul : le déjeuner et le dîner restent servis.
    const incomplets = repasIncomplets(['laitier', 'oeufs']);
    expect(incomplets.length).toBeGreaterThan(0);
    expect(incomplets.every((ligne) => ligne.includes('Petit-déjeuner'))).toBe(true);
  });

  test('les titres de nos recettes sont uniques', () => {
    const vus = new Set<string>();
    const doublons: string[] = [];
    for (const r of MAISON) {
      const cle = r.title.toLowerCase();
      if (vus.has(cle)) doublons.push(r.title);
      vus.add(cle);
    }
    expect(doublons).toEqual([]);
  });

  test('les valeurs annoncées sont cohérentes', () => {
    for (const r of MAISON) {
      // Une portion de repas plausible, et des protéines qui ne dépassent pas ce que le plat pèse.
      expect(r.kcal).toBeGreaterThanOrEqual(250);
      expect(r.kcal).toBeLessThanOrEqual(700);
      expect(r.prot).toBeGreaterThan(0);
      // 4 kcal par gramme de protéine : elles ne peuvent pas dépasser l'apport total du plat.
      expect(r.prot * 4).toBeLessThanOrEqual(r.kcal);
    }
  });
});
