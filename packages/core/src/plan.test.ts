/**
 * Cohérence des recommandations : macros, journée alimentaire et semaine d'entraînement.
 * `bun test`
 */

import { describe, expect, test } from 'bun:test';
import {
  buildMacros,
  computeMetrics,
  energyBreakdown,
  type Metrics,
  proteinReferenceWeight,
  rateAssessment,
} from './calc';
import type { GoalKey } from './constants';
import { buildRecipeSuggestions, EXCLUSIONS, MAX_PORTIONS, platMaison, snackKcal } from './recipes';
import { buildWeek } from './training';

/** Éventail de profils : léger / lourd, sédentaire / très actif, les quatre objectifs. */
const PROFILS: {
  nom: string;
  sexe: 'femme' | 'homme';
  age: string;
  taille: string;
  poids: string;
}[] = [
  { nom: 'femme mince', sexe: 'femme', age: '25', taille: '160', poids: '50' },
  { nom: 'femme moyenne', sexe: 'femme', age: '35', taille: '167', poids: '65' },
  { nom: 'homme moyen', sexe: 'homme', age: '30', taille: '178', poids: '80' },
  { nom: 'homme en surpoids', sexe: 'homme', age: '45', taille: '175', poids: '105' },
  { nom: 'femme obésité', sexe: 'femme', age: '50', taille: '162', poids: '100' },
];

const COLORS = { prot: '#2e7d54', fat: '#b06f10', carb: '#3a6ea5' };

const GOALS: GoalKey[] = ['seche', 'recomp', 'masse', 'maintien'];

function metricsFor(
  p: (typeof PROFILS)[number],
  daily: number,
  sessions: number,
  goal: GoalKey,
): Metrics {
  const m = computeMetrics({ ...p, daily, sessions, goal });
  if (!m) throw new Error('métriques attendues');
  return m;
}

/** Bas, milieu et haut de l'échelle d'activité : facteurs 1,2 · 1,42 · 1,86. */
const NIVEAUX = [
  { daily: 0, sessions: 0 },
  { daily: 1, sessions: 2 },
  { daily: 3, sessions: 4 },
];

function forEachProfile(
  fn: (m: Metrics, daily: number, sessions: number, goal: GoalKey, nom: string) => void,
) {
  for (const p of PROFILS) {
    for (const { daily, sessions } of NIVEAUX) {
      for (const goal of GOALS) {
        fn(
          metricsFor(p, daily, sessions, goal),
          daily,
          sessions,
          goal,
          `${p.nom} / act ${daily}-${sessions} / ${goal}`,
        );
      }
    }
  }
}

describe('macronutriments', () => {
  test('les trois macros couvrent l’apport visé, sans valeur négative', () => {
    forEachProfile((m, _d, _s, _g, nom) => {
      const macros = buildMacros(m, COLORS);
      const total = macros.reduce((sum, x) => sum + x.kcal, 0);
      for (const macro of macros) {
        expect(macro.grams).toBeGreaterThanOrEqual(0);
      }
      // Les arrondis au gramme laissent quelques kcal d'écart.
      expect(Math.abs(total - m.target)).toBeLessThanOrEqual(12);
      expect(nom).toBeTruthy();
    });
  });

  test('les protéines se calculent sur un poids ajusté au-delà d’un IMC de 30', () => {
    const obese = metricsFor(PROFILS[4], 1, 2, 'seche');
    expect(obese.bmi).toBeGreaterThan(30);
    const ref = proteinReferenceWeight(obese);
    expect(ref).toBeLessThan(obese.poids);
    expect(ref).toBeGreaterThan(obese.healthyMax);

    const normal = metricsFor(PROFILS[2], 1, 2, 'seche');
    expect(proteinReferenceWeight(normal)).toBe(normal.poids);
  });

  test('les protéines restent dans une fourchette utilisable (1,2 à 2,4 g/kg de référence)', () => {
    forEachProfile((m, _d, _s, _g, nom) => {
      const [prot] = buildMacros(m, COLORS);
      const gParKg = prot.grams / proteinReferenceWeight(m);
      expect(gParKg).toBeGreaterThanOrEqual(1.2);
      expect(gParKg).toBeLessThanOrEqual(2.4);
      expect(nom).toBeTruthy();
    });
  });

  test('les lipides ne descendent jamais sous 0,6 g par kg de référence', () => {
    forEachProfile((m) => {
      const [, fat] = buildMacros(m, COLORS);
      expect(fat.grams).toBeGreaterThanOrEqual(Math.round(0.6 * proteinReferenceWeight(m)) - 1);
    });
  });

  test('il reste toujours des glucides, même en déficit serré', () => {
    forEachProfile((m) => {
      const [, , carb] = buildMacros(m, COLORS);
      expect(carb.grams).toBeGreaterThan(0);
    });
  });
});

/**
 * Un catalogue d'essai, écrit ici plutôt qu'importé.
 *
 * `packages/content` dépend de ce module ; l'importer en retour fermerait le cycle. Et ces tests
 * portent sur le moteur, pas sur le contenu : ils doivent rester vrais quel que soit le catalogue
 * publié, et ne doivent surtout pas servir à vérifier quoi que ce soit sur les recettes réelles —
 * une assertion sur les doublons a vécu ici, et n'en voyait que trois sur soixante-deux.
 *
 * Seize plats et non trois : le plancher de densité protéique ne mord que s'il reste au moins huit
 * plats denses pour un moment de la journée. En dessous, le moteur complète par les mieux classés
 * — c'est sa règle — et un catalogue trop court ne montrerait jamais le plancher à l'œuvre.
 *
 * Ce qui porte sur le catalogue publié est dans `packages/content/src/suggestions.test.ts`.
 */
const essai = (
  slug: string,
  kcal: number,
  prot: number,
  slot: 'matin' | 'plat',
  base: Parameters<typeof platMaison>[0]['base'],
) => platMaison({ slug, title: `Plat ${slug}`, kcal, prot, slot, base });

/** Les deux plats sous le plancher de 7 g de protéines pour 100 kcal. */
const PEU_DENSES = ['dahl', 'risotto'];

const ESSAI = [
  essai('omelette', 300, 22, 'matin', 'oeufs'),
  essai('skyr', 320, 28, 'matin', 'laitier'),
  essai('porridge', 410, 30, 'matin', 'cereale'),
  essai('pancakes', 380, 15, 'matin', 'cereale'),
  essai('curry', 400, 34, 'plat', 'volaille'),
  essai('dinde', 360, 33, 'plat', 'volaille'),
  essai('chili', 460, 35, 'plat', 'boeuf'),
  essai('boulettes', 420, 31, 'plat', 'boeuf'),
  essai('saumon', 480, 38, 'plat', 'poisson'),
  essai('cabillaud', 340, 34, 'plat', 'poisson'),
  essai('porc', 450, 33, 'plat', 'porc'),
  essai('tofu', 350, 26, 'plat', 'soja'),
  essai('tempeh', 430, 31, 'plat', 'soja'),
  essai('frittata', 380, 27, 'plat', 'oeufs'),
  essai('dahl', 380, 18, 'plat', 'legumineuse'),
  essai('risotto', 480, 14, 'plat', 'cereale'),
];

const slugsDe = (repas: ReturnType<typeof buildRecipeSuggestions>) =>
  repas.flatMap((r) => r.recipes.map((x) => x.slug));

describe('recettes proposées', () => {
  test('chaque repas propose deux recettes, sans jamais répéter la même', () => {
    forEachProfile((m, _d, _s, goal, nom) => {
      const meals = buildRecipeSuggestions(m, goal, ESSAI);
      expect(meals).toHaveLength(3);
      const slugs = slugsDe(meals);
      expect(`${nom} → ${slugs.length}`).toBe(`${nom} → 6`);
      expect(new Set(slugs).size).toBe(6);
    });
  });

  test('chaque repas porte sa clé, et chaque proposition celle de son repas', () => {
    const repas = buildRecipeSuggestions(
      metricsFor(PROFILS[2], 1, 2, 'maintien'),
      'maintien',
      ESSAI,
    );
    expect(repas.map((r) => r.cle)).toEqual(['matin', 'midi', 'soir']);
    expect(repas.map((r) => r.name)).toEqual(['Petit-déjeuner', 'Déjeuner', 'Dîner']);
    for (const r of repas) {
      expect(r.recipes.map((x) => x.repas)).toEqual([r.cle, r.cle]);
      expect(r.recipes.map((x) => x.slotKey)).toEqual([`${r.cle}-0`, `${r.cle}-1`]);
    }
  });

  test('les deux recettes d’un même repas ne reposent jamais sur le même ingrédient', () => {
    forEachProfile((m, _d, _s, goal, nom) => {
      for (const meal of buildRecipeSuggestions(m, goal, ESSAI)) {
        const bases = meal.recipes.map((r) => r.base);
        expect(`${nom} → ${new Set(bases).size}`).toBe(`${nom} → ${bases.length}`);
      }
    });
  });

  test('les plats de midi et du soir se répartissent sur quatre ingrédients distincts', () => {
    forEachProfile((m, _d, _s, goal) => {
      const bases = buildRecipeSuggestions(m, goal, ESSAI)
        .filter((meal) => meal.cle !== 'matin')
        .flatMap((meal) => meal.recipes.map((r) => r.base));
      expect(new Set(bases).size).toBe(4);
    });
  });

  test('en déficit, aucun plat sous le plancher de densité protéique n’est proposé', () => {
    // Le dahl tombe à 4,7 g de protéines pour 100 kcal, sous le plancher de 7. En déficit, il
    // remplirait l'assiette sans protéger le muscle : il ne sort pas, même à force de « changer ».
    forEachProfile((m, _d, _s, goal) => {
      if (goal !== 'seche' && goal !== 'recomp') return;
      for (let saut = 0; saut < 12; saut++) {
        const slugs = slugsDe(
          buildRecipeSuggestions(m, goal, ESSAI, { offsets: { 'midi-0': saut, 'soir-1': saut } }),
        );
        for (const peuDense of PEU_DENSES) expect(slugs).not.toContain(peuDense);
      }
    });
  });

  test('en déficit, quand trop peu de plats tiennent le plancher, les mieux classés complètent', () => {
    // Un repas sans proposition serait pire qu'un repas moins dense.
    const m = metricsFor(PROFILS[2], 1, 2, 'seche');
    const court = ESSAI.filter((r) => r.slot === 'matin' || PEU_DENSES.includes(r.slug));
    const repas = buildRecipeSuggestions(m, 'seche', court);
    expect(repas[1].recipes.length + repas[2].recipes.length).toBe(2);
  });

  test('hors déficit, toute recette qui passe les filtres est proposable', () => {
    for (const goal of ['masse', 'maintien'] as const) {
      const m = metricsFor(PROFILS[2], 1, 2, goal);
      const vus = new Set<string>();
      for (let saut = 0; saut < ESSAI.length; saut++) {
        const repas = buildRecipeSuggestions(m, goal, ESSAI, {
          offsets: { 'matin-0': saut, 'midi-0': saut },
        });
        for (const slug of slugsDe(repas)) vus.add(slug);
      }
      expect([...vus].sort()).toEqual(ESSAI.map((r) => r.slug).sort());
    }
  });

  test('les filtres d’ingrédients écartent vraiment l’ingrédient, à chaque repas', () => {
    const m = metricsFor(PROFILS[2], 1, 2, 'seche');
    for (const { key } of EXCLUSIONS) {
      for (const meal of buildRecipeSuggestions(m, 'seche', ESSAI, { excluded: [key] })) {
        expect(meal.recipes.length).toBeGreaterThan(0);
        for (const r of meal.recipes) {
          if (key === 'vegetarien') {
            expect(r.contient).not.toContain('viande');
            expect(r.contient).not.toContain('poisson');
          } else {
            expect(r.contient).not.toContain(key);
          }
        }
      }
    }
  });

  test('un repas sans candidat rend une liste vide, pas une exception', () => {
    const m = metricsFor(PROFILS[2], 1, 2, 'maintien');
    const repas = buildRecipeSuggestions(
      m,
      'maintien',
      ESSAI.filter((r) => r.slot === 'plat'),
    );
    expect(repas[0].recipes).toEqual([]);
    expect(repas[0].budget).toBeGreaterThan(0);
    expect(repas[1].recipes).toHaveLength(2);
  });

  test('sans aucune recette, trois repas vides', () => {
    const m = metricsFor(PROFILS[2], 1, 2, 'seche');
    expect(buildRecipeSuggestions(m, 'seche', []).map((r) => r.recipes)).toEqual([[], [], []]);
  });

  test('les budgets des repas couvrent 90 % de l’apport visé', () => {
    forEachProfile((m, _d, _s, goal) => {
      const total = buildRecipeSuggestions(m, goal, ESSAI).reduce(
        (sum, meal) => sum + meal.budget,
        0,
      );
      // Somme des parts (25 + 35 + 30 %), aux arrondis près.
      expect(Math.abs(total - m.target * 0.9)).toBeLessThanOrEqual(3);
      expect(snackKcal(m)).toBeGreaterThan(0);
    });
  });

  test('les portions rapprochent chaque recette du budget de son repas', () => {
    forEachProfile((m, _d, _s, goal) => {
      for (const meal of buildRecipeSuggestions(m, goal, ESSAI)) {
        for (const recipe of meal.recipes) {
          expect(recipe.portions).toBeGreaterThanOrEqual(0.5);
          expect(recipe.portions).toBeLessThanOrEqual(MAX_PORTIONS);
          // Sauf butée de portions, l'écart au budget reste sous une demi-portion.
          if (recipe.portions > 0.5 && recipe.portions < MAX_PORTIONS) {
            expect(Math.abs(recipe.totalKcal - meal.budget)).toBeLessThan(recipe.kcal * 0.5 + 1);
          }
          // Le manque est annoncé dès qu'il dépasse le bruit des tables, jamais passé sous silence.
          const manque = meal.budget - recipe.totalKcal;
          expect(recipe.missingKcal).toBe(manque >= 80 ? manque : 0);
        }
      }
    });
  });

  test('le tirage est stable à profil égal : le serveur et le client voient la même chose', () => {
    forEachProfile((m, _d, _s, goal) => {
      expect(slugsDe(buildRecipeSuggestions(m, goal, ESSAI))).toEqual(
        slugsDe(buildRecipeSuggestions(m, goal, ESSAI)),
      );
    });
  });

  test('le tirage dépend du profil : deux profils ne voient pas tous la même chose', () => {
    const journees = new Set<string>();
    forEachProfile((m, _d, _s, goal) => {
      journees.add(slugsDe(buildRecipeSuggestions(m, goal, ESSAI)).join());
    });
    // 60 combinaisons de profils et d'objectifs : si le tirage était figé, il n'y en aurait qu'une.
    expect(journees.size).toBeGreaterThanOrEqual(20);
  });

  test('mêmes propositions tout au long d’un jour, d’autres le lendemain', () => {
    const m = metricsFor(PROFILS[2], 1, 2, 'maintien');
    const du = (jour: string) => slugsDe(buildRecipeSuggestions(m, 'maintien', ESSAI, { jour }));

    expect(du('2026-12-27')).toEqual(du('2026-12-27'));
    // Sept jours de suite ne donnent pas sept fois la même journée : sans le jour dans la graine,
    // un menu qui repart chaque matin reproposerait chaque matin les mêmes six plats.
    const semaine = ['27', '28', '29', '30', '31'].map((j) => du(`2026-12-${j}`).join());
    expect(new Set(semaine).size).toBeGreaterThanOrEqual(4);
  });

  test('sans jour, le tirage ne dépend que du profil', () => {
    // Le cas du pré-rendu et des tests : aucune date n'est lue en cachette.
    const m = metricsFor(PROFILS[2], 1, 2, 'maintien');
    expect(slugsDe(buildRecipeSuggestions(m, 'maintien', ESSAI))).toEqual(
      slugsDe(buildRecipeSuggestions(m, 'maintien', ESSAI, {})),
    );
  });

  test('« changer » propose un autre plat, sans toucher aux cinq autres', () => {
    const m = metricsFor(PROFILS[2], 1, 2, 'seche');
    const avant = buildRecipeSuggestions(m, 'seche', ESSAI);
    const cle = avant[2].recipes[1].slotKey;
    const apres = buildRecipeSuggestions(m, 'seche', ESSAI, { offsets: { [cle]: 1 } });

    expect(apres[2].recipes[1].slug).not.toBe(avant[2].recipes[1].slug);
    // Les autres créneaux ne bougent pas : changer un plat n'est pas rebattre la journée.
    expect(slugsDe(apres).slice(0, 5)).toEqual(slugsDe(avant).slice(0, 5));
  });

  test('« changer » plusieurs fois de suite ne repropose jamais le même plat', () => {
    const m = metricsFor(PROFILS[1], 1, 2, 'maintien');
    const vus = new Set<string>();
    for (let i = 0; i < 6; i++) {
      const meal = buildRecipeSuggestions(m, 'maintien', ESSAI, { offsets: { 'midi-0': i } })[1];
      vus.add(meal.recipes[0].slug);
    }
    expect(vus.size).toBe(6);
  });

  test('« changer » au-delà de ce qui reste fait le tour, sans rien vider ni rien répéter', () => {
    const m = metricsFor(PROFILS[2], 1, 2, 'maintien');
    const seul = ESSAI.filter((r) => r.slug === 'chili');
    const repas = buildRecipeSuggestions(m, 'maintien', seul, { offsets: { 'midi-0': 50 } });
    // Un seul plat au catalogue : il reste proposé à midi, et ne l'est pas une seconde fois le soir.
    expect(slugsDe(repas)).toEqual(['chili']);
    expect(repas[1].recipes[0].slotKey).toBe('midi-0');

    // Sur un catalogue normal, le tour complet ramène à la première proposition.
    const depart = buildRecipeSuggestions(m, 'maintien', ESSAI)[1].recipes[0].slug;
    const tours = new Set<string>();
    let retour = -1;
    for (let i = 1; i <= ESSAI.length && retour < 0; i++) {
      const slug = buildRecipeSuggestions(m, 'maintien', ESSAI, { offsets: { 'midi-0': i } })[1]
        .recipes[0].slug;
      if (slug === depart) retour = i;
      else {
        expect(tours.has(slug)).toBe(false);
        tours.add(slug);
      }
    }
    expect(retour).toBeGreaterThan(1);
  });
});

describe('plats retenus', () => {
  const m = metricsFor(PROFILS[2], 1, 2, 'maintien');

  test('sans rien de retenu, aucun repas n’a de plat retenu', () => {
    expect(buildRecipeSuggestions(m, 'maintien', ESSAI).map((r) => r.retenu)).toEqual([
      null,
      null,
      null,
    ]);
  });

  test('un plat retenu occupe son repas, et n’est proposé nulle part ailleurs', () => {
    for (let saut = 0; saut < 10; saut++) {
      const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, {
        retenus: { midi: 'chili' },
        offsets: { 'midi-0': saut, 'soir-0': saut, 'soir-1': saut },
      });
      expect(repas[1].retenu?.slug).toBe('chili');
      expect(repas[1].retenu?.repas).toBe('midi');
      expect(slugsDe(repas)).not.toContain('chili');
    }
  });

  test('les portions d’un plat retenu sont celles de son repas', () => {
    const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, {
      retenus: { midi: 'chili', soir: 'chili' },
    });
    expect(repas[1].retenu?.totalKcal).toBe(Math.round(460 * (repas[1].retenu?.portions ?? 0)));
    expect(repas[1].budget).toBeGreaterThan(repas[2].budget);
    expect(repas[2].retenu?.slotKey).toBe('soir');
  });

  test('la base d’un plat retenu est tenue pour servie', () => {
    // Le chili (bœuf) est au menu de midi : tant que d'autres bases restent, aucun bœuf le soir,
    // ni en seconde proposition de midi.
    for (const jour of ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30']) {
      const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, {
        jour,
        retenus: { midi: 'chili' },
      });
      const bases = [...repas[1].recipes, ...repas[2].recipes].map((r) => r.base);
      expect(bases).not.toContain('boeuf');
    }
  });

  test('un plat retenu le soir pèse déjà sur les propositions de midi', () => {
    for (const jour of ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30']) {
      const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, {
        jour,
        retenus: { soir: 'saumon' },
      });
      expect(repas[1].recipes.map((r) => r.base)).not.toContain('poisson');
    }
  });

  test('un plat retenu reste au menu même sous le plancher de densité', () => {
    const seche = metricsFor(PROFILS[2], 1, 2, 'seche');
    const repas = buildRecipeSuggestions(seche, 'seche', ESSAI, { retenus: { soir: 'dahl' } });
    expect(repas[2].retenu?.slug).toBe('dahl');
    // Le garde-fou continue de tenir pour ce qui est proposé.
    expect(slugsDe(repas)).not.toContain('risotto');
  });

  test('un slug inconnu, ou d’un autre moment de la journée, est ignoré', () => {
    const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, {
      retenus: { midi: 'disparue', soir: 'porridge' },
    });
    expect(repas[1].retenu).toBeNull();
    expect(repas[2].retenu).toBeNull();
    expect(repas[1].recipes).toHaveLength(2);
  });

  test('choisir un plat proposé laisse en place les propositions des autres repas', () => {
    // On choisit un plat, on ne relance pas un tirage : celui qui a retenu son déjeuner et
    // s'apprêtait à prendre un dîner doit le retrouver où il l'a vu. « Changer » y compris — les
    // décalages déjà demandés font partie de ce qui est affiché.
    const propositions = (repas: ReturnType<typeof buildRecipeSuggestions>, cle: string) =>
      repas.find((r) => r.cle === cle)?.recipes.map((r) => r.slug);

    for (const objectif of ['maintien', 'seche'] as const) {
      const mm = metricsFor(PROFILS[2], 1, 2, objectif);
      for (const jour of ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30']) {
        for (const offsets of [{}, { 'midi-0': 2, 'soir-1': 1 }] as Record<string, number>[]) {
          const avant = buildRecipeSuggestions(mm, objectif, ESSAI, { jour, offsets });
          for (const repas of avant) {
            for (const plat of repas.recipes) {
              const apres = buildRecipeSuggestions(mm, objectif, ESSAI, {
                jour,
                offsets,
                retenus: { [repas.cle]: plat.slug },
              });
              for (const autre of avant.filter((r) => r.cle !== repas.cle)) {
                expect(propositions(apres, autre.cle)).toEqual(propositions(avant, autre.cle));
              }
            }
          }
        }
      }
    }
  });

  test('un repas dont le plat est retenu ne propose plus rien', () => {
    const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, { retenus: { midi: 'chili' } });
    expect(repas[1].recipes).toEqual([]);
    expect(repas[2].recipes).toHaveLength(2);
  });
});

describe('semaine d’entraînement', () => {
  test('toujours au moins deux séances, quatre au maximum', () => {
    forEachProfile((m, daily, sessions, goal) => {
      const week = buildWeek(m, daily, sessions, goal);
      expect(week.strengthPerWeek).toBeGreaterThanOrEqual(2);
      expect(week.strengthPerWeek).toBeLessThanOrEqual(4);
      expect(week.sessions).toHaveLength(week.strengthPerWeek);
    });
  });

  test('les séances portent des titres distincts, même quand la rotation se répète', () => {
    const m = metricsFor(PROFILS[2], 3, 4, 'masse');
    const week = buildWeek(m, 3, 4, 'masse');
    expect(week.strengthPerWeek).toBe(4);
    expect(new Set(week.sessions.map((s) => s.title)).size).toBe(4);
  });

  test('chaque exercice propose une version plus facile et une plus difficile', () => {
    const m = metricsFor(PROFILS[0], 0, 0, 'seche');
    for (const session of buildWeek(m, 0, 0, 'seche').sessions) {
      expect(session.exercises.length).toBeGreaterThanOrEqual(4);
      for (const ex of session.exercises) {
        expect(ex.easier.length).toBeGreaterThan(0);
        expect(ex.harder.length).toBeGreaterThan(0);
      }
    }
  });

  test('le cardio n’est proposé que là où il a du sens', () => {
    const m = metricsFor(PROFILS[3], 0, 0, 'seche');
    expect(buildWeek(m, 0, 0, 'seche').cardio.join(' ')).toContain('marches rapides');
    const masse = metricsFor(PROFILS[2], 1, 2, 'masse');
    expect(buildWeek(masse, 1, 2, 'masse').cardio.join(' ')).toContain('sans creuser');
  });
});

describe('lecture du rythme et de la dépense', () => {
  test('au-delà de 1 % du poids par semaine, le rythme est signalé comme rapide', () => {
    const m = metricsFor(PROFILS[2], 1, 2, 'seche'); // 80 kg
    expect(rateAssessment(m, -0.5).level).toBe('bon');
    expect(rateAssessment(m, -1.2).level).toBe('rapide');
    expect(rateAssessment(m, -0.1).level).toBe('lent');
  });

  test('la décomposition de la dépense fait 100 % et reste cohérente', () => {
    forEachProfile((m) => {
      const e = energyBreakdown(m);
      expect(e.bmr + e.movement).toBe(m.tdee);
      expect(e.bmrPct + e.movementPct).toBeGreaterThanOrEqual(99);
      expect(e.bmrPct + e.movementPct).toBeLessThanOrEqual(101);
    });
  });
});

describe('recettes gardées', () => {
  const m = metricsFor(PROFILS[2], 1, 2, 'maintien');
  const JOURS = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'];

  test('à garde-fous égaux, un favori est proposé avant les autres', () => {
    for (const jour of JOURS) {
      const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, { jour, favoris: ['dahl'] });
      expect(repas[1].recipes[0].slug).toBe('dahl');
    }
  });

  test('sans favori, ou avec un favori inconnu, le tirage est celui d’avant', () => {
    const sans = slugsDe(buildRecipeSuggestions(m, 'maintien', ESSAI));
    expect(slugsDe(buildRecipeSuggestions(m, 'maintien', ESSAI, { favoris: [] }))).toEqual(sans);
    expect(
      slugsDe(buildRecipeSuggestions(m, 'maintien', ESSAI, { favoris: ['disparue'] })),
    ).toEqual(sans);
  });

  test('en déficit, un favori sous le plancher de densité n’est pas proposé', () => {
    const seche = metricsFor(PROFILS[2], 1, 2, 'seche');
    for (let saut = 0; saut < 12; saut++) {
      const repas = buildRecipeSuggestions(seche, 'seche', ESSAI, {
        favoris: ['dahl'],
        offsets: { 'midi-0': saut, 'midi-1': saut, 'soir-0': saut, 'soir-1': saut },
      });
      expect(slugsDe(repas)).not.toContain('dahl');
    }
  });

  test('un favori écarté par un filtre n’est pas proposé', () => {
    for (let saut = 0; saut < 12; saut++) {
      const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, {
        favoris: ['saumon'],
        excluded: ['poisson'],
        offsets: { 'midi-0': saut, 'midi-1': saut, 'soir-0': saut, 'soir-1': saut },
      });
      expect(slugsDe(repas)).not.toContain('saumon');
    }
  });

  test('deux favoris de même base ne sortent pas dans le même repas', () => {
    // Curry et dinde reposent tous deux sur la volaille : l'un sort, l'autre attend son tour.
    for (const jour of JOURS) {
      const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, {
        jour,
        favoris: ['curry', 'dinde'],
      });
      expect(['curry', 'dinde']).toContain(repas[1].recipes[0].slug);
      for (const r of repas) {
        const bases = r.recipes.map((x) => x.base);
        expect(new Set(bases).size).toBe(bases.length);
      }
      // Tant que d'autres ingrédients restent, la volaille n'est servie qu'une fois dans la journée.
      const volailles = [...repas[1].recipes, ...repas[2].recipes].filter(
        (x) => x.base === 'volaille',
      );
      expect(volailles).toHaveLength(1);
    }
  });

  test('un favori du matin ne déborde pas sur les plats', () => {
    const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, { favoris: ['porridge'] });
    expect(repas[0].recipes[0].slug).toBe('porridge');
    expect(slugsDe(repas.slice(1))).not.toContain('porridge');
  });
});
