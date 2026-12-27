/**
 * Ce que ce fichier protège : la part d'un repas, et le menu du jour.
 *
 * Une règle les tient ensemble — **la fiche d'une recette et l'écran « Manger » disent le même
 * chiffre**. Les deux affichent combien de portions prendre pour un repas ; calculés à deux
 * endroits, ils finiraient par diverger d'une demi-portion, et l'utilisateur passerait de l'un à
 * l'autre en voyant deux réponses à la même question.
 *
 * `bun test`
 */

import { describe, expect, test } from 'bun:test';
import { computeMetrics, type Metrics } from './calc';
import { kcal } from './format';
import {
  lireRepas,
  type Part,
  partDuRepas,
  phrasesPart,
  portionsDeDepart,
  repasPossibles,
  TEXTES_PART,
} from './menu';
import { buildRecipeSuggestions, platMaison } from './recipes';

function metriques(goal: 'seche' | 'maintien' | 'masse' = 'maintien'): Metrics {
  const m = computeMetrics({
    sexe: 'homme',
    age: '30',
    taille: '178',
    poids: '80',
    daily: 1,
    sessions: 2,
    goal,
  });
  if (!m) throw new Error('métriques attendues');
  return m;
}

const ESSAI = [
  platMaison({
    slug: 'porridge',
    title: 'Porridge',
    kcal: 410,
    prot: 30,
    slot: 'matin',
    base: 'cereale',
  }),
  platMaison({
    slug: 'omelette',
    title: 'Omelette',
    kcal: 300,
    prot: 22,
    slot: 'matin',
    base: 'oeufs',
  }),
  platMaison({ slug: 'chili', title: 'Chili', kcal: 460, prot: 35, slot: 'plat', base: 'boeuf' }),
  platMaison({
    slug: 'curry',
    title: 'Curry',
    kcal: 400,
    prot: 34,
    slot: 'plat',
    base: 'volaille',
  }),
  platMaison({
    slug: 'saumon',
    title: 'Saumon',
    kcal: 480,
    prot: 38,
    slot: 'plat',
    base: 'poisson',
  }),
  platMaison({ slug: 'tofu', title: 'Tofu', kcal: 350, prot: 26, slot: 'plat', base: 'soja' }),
];

const PART: Part = {
  repas: 'midi',
  budget: 735,
  portions: 1.5,
  totalKcal: 690,
  totalProt: 52,
  missingKcal: 0,
};

describe('la part d’un repas', () => {
  test('la part de la fiche est celle de « Manger », au chiffre près', () => {
    for (const goal of ['seche', 'maintien', 'masse'] as const) {
      const m = metriques(goal);
      for (const repas of buildRecipeSuggestions(m, goal, ESSAI)) {
        for (const s of repas.recipes) {
          expect(partDuRepas(s, m, repas.cle)).toEqual({
            repas: repas.cle,
            budget: repas.budget,
            portions: s.portions,
            totalKcal: s.totalKcal,
            totalProt: s.totalProt,
            missingKcal: s.missingKcal,
          });
        }
      }
    }
  });

  test('déjeuner et dîner n’ont pas le même budget', () => {
    const m = metriques();
    expect(partDuRepas(ESSAI[2], m, 'matin').budget).toBe(Math.round(m.target * 0.25));
    expect(partDuRepas(ESSAI[2], m, 'midi').budget).toBe(Math.round(m.target * 0.35));
    expect(partDuRepas(ESSAI[2], m, 'soir').budget).toBe(Math.round(m.target * 0.3));
  });

  test('un plat se mange au déjeuner ou au dîner, une recette du matin au petit-déjeuner', () => {
    expect(repasPossibles('matin')).toEqual(['matin']);
    expect(repasPossibles('plat')).toEqual(['midi', 'soir']);
  });

  test('un repas illisible ou hors du moment retombe sur le premier possible', () => {
    expect(lireRepas('soir', 'plat')).toBe('soir');
    expect(lireRepas('midi', 'plat')).toBe('midi');
    expect(lireRepas('soir', 'matin')).toBe('matin');
    expect(lireRepas('matin', 'plat')).toBe('midi');
    expect(lireRepas(undefined, 'plat')).toBe('midi');
    expect(lireRepas('gouter', 'plat')).toBe('midi');
    // Un paramètre répété dans l'adresse arrive en tableau : il ne désigne aucun repas.
    expect(lireRepas(['midi', 'soir'], 'plat')).toBe('midi');
  });

  test('le sélecteur ne démarre jamais sous la part', () => {
    expect(portionsDeDepart(4, { ...PART, portions: 1.5 })).toBe(4);
    expect(portionsDeDepart(1, { ...PART, portions: 1.5 })).toBe(1.5);
    expect(portionsDeDepart(2, { ...PART, portions: 2 })).toBe(2);
    expect(portionsDeDepart(2, null)).toBe(2);
  });

  test('les phrases de la part', () => {
    const p = phrasesPart(PART);
    expect(p.repas).toBe('Pour votre déjeuner : 1,5 portion');
    expect(p.apport).toBe('690 kcal sur environ 735 · 52 g de protéines');
    expect(p.manque).toBeNull();
  });

  test('le repas et le nombre de portions s’accordent', () => {
    expect(phrasesPart({ ...PART, repas: 'matin', portions: 2 }).repas).toBe(
      'Pour votre petit-déjeuner : 2 portions',
    );
    expect(phrasesPart({ ...PART, repas: 'soir', portions: 1 }).repas).toBe(
      'Pour votre dîner : 1 portion',
    );
    expect(phrasesPart({ ...PART, portions: 0.5 }).repas).toBe('Pour votre déjeuner : 0,5 portion');
  });

  test('les milliers s’écrivent comme partout ailleurs', () => {
    const p = phrasesPart({ ...PART, totalKcal: 1280, budget: 1400 });
    expect(p.apport).toBe(`${kcal(1280)} kcal sur environ ${kcal(1400)} · 52 g de protéines`);
  });

  test('un manque est annoncé, avec de quoi le combler', () => {
    expect(phrasesPart({ ...PART, missingKcal: 180 }).manque).toBe(
      'Il manquera 180 kcal pour le repère de ce repas : ajoutez du pain, du riz ou un laitage plutôt qu’une portion de plus.',
    );
  });

  test('les textes de la carte', () => {
    expect(TEXTES_PART.titre).toBe('Votre part');
    expect(TEXTES_PART.portions).toBe('Combien de portions ?');
    expect(TEXTES_PART.invitation.length).toBeGreaterThan(20);
  });
});
