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
import { buildMacros, computeMetrics, type Metrics } from './calc';
import { kcal } from './format';
import {
  choixValides,
  gesteDuMenu,
  introMenu,
  ligneDuPlat,
  lireRepas,
  type Part,
  partDuRepas,
  phraseAjustee,
  phraseCollation,
  phrasesMenu,
  phrasesPart,
  portionsDeDepart,
  repasPossibles,
  repasSansRecette,
  TEXTES_FAVORIS,
  TEXTES_MENU,
  TEXTES_PART,
  type TotalMenu,
  totalDuMenu,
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

describe('ce qui reste d’un choix', () => {
  test('un filtre, une recette disparue ou un mauvais moment libèrent le plat', () => {
    expect(
      choixValides({ matin: 'porridge', midi: 'saumon', soir: 'disparue' }, ESSAI, ['poisson']),
    ).toEqual({ matin: 'porridge' });
    // Un porridge au dîner ne se lit pas : la clé de repas et le moment de la recette doivent aller ensemble.
    expect(choixValides({ soir: 'porridge' }, ESSAI, [])).toEqual({});
    expect(choixValides({ matin: 'chili' }, ESSAI, [])).toEqual({});
  });

  test('sans filtre et sur des recettes connues, rien ne bouge', () => {
    const choix = { matin: 'omelette', midi: 'chili', soir: 'tofu' };
    expect(choixValides(choix, ESSAI, [])).toEqual(choix);
    expect(choixValides({}, ESSAI, ['vegetarien'])).toEqual({});
  });

  test('le même plat à midi et le soir reste un choix : c’est celui de l’utilisateur', () => {
    expect(choixValides({ midi: 'chili', soir: 'chili' }, ESSAI, [])).toEqual({
      midi: 'chili',
      soir: 'chili',
    });
  });
});

describe('le total du menu', () => {
  const m = metriques();
  const avec = (retenus: Record<string, string>) =>
    buildRecipeSuggestions(m, 'maintien', ESSAI, { retenus });

  const T: TotalMenu = {
    kcal: 1420,
    prot: 96,
    cibleKcal: 2100,
    cibleProt: 140,
    restants: ['soir'],
  };

  test('un repas que les filtres vident n’est pas « à choisir »', () => {
    // « sans laitages » et « sans œufs » ne laissent aucun petit-déjeuner : annoncer qu'il reste
    // à choisir, sous une carte qui dit qu'aucune recette ne passe, serait demander l'impossible.
    const sansMatin = ESSAI.filter((plat) => plat.slot !== 'matin');
    const repas = buildRecipeSuggestions(m, 'maintien', sansMatin, { retenus: { midi: 'chili' } });
    expect(repas[0].recipes).toEqual([]);
    expect(totalDuMenu(repas, m)?.restants).toEqual(['soir']);
  });

  test('rien de retenu : pas de total à annoncer', () => {
    expect(totalDuMenu(avec({}), m)).toBeNull();
  });

  test('il additionne les parts retenues, face aux repères de la page', () => {
    const repas = avec({ midi: 'chili', soir: 'tofu' });
    const total = totalDuMenu(repas, m);
    expect(total?.kcal).toBe((repas[1].retenu?.totalKcal ?? 0) + (repas[2].retenu?.totalKcal ?? 0));
    expect(total?.prot).toBe((repas[1].retenu?.totalProt ?? 0) + (repas[2].retenu?.totalProt ?? 0));
    expect(total?.cibleKcal).toBe(m.target);
    expect(total?.cibleProt).toBe(buildMacros(m, { prot: '', fat: '', carb: '' })[0].grams);
    expect(total?.restants).toEqual(['matin']);
  });

  test('les phrases du menu', () => {
    expect(phrasesMenu(T)).toEqual({
      total: `Votre menu : ${kcal(1420)} kcal sur ${kcal(2100)}, 96 g de protéines sur 140.`,
      suite: 'Il reste le dîner à choisir.',
    });
  });

  test('ce qui reste à choisir se dit dans l’ordre de la journée', () => {
    expect(phrasesMenu({ ...T, restants: ['matin', 'soir'] }).suite).toBe(
      'Il reste le petit-déjeuner et le dîner à choisir.',
    );
    expect(phrasesMenu({ ...T, restants: ['matin', 'midi'] }).suite).toBe(
      'Il reste le petit-déjeuner et le déjeuner à choisir.',
    );
    expect(phrasesMenu({ ...T, restants: ['midi'] }).suite).toBe('Il reste le déjeuner à choisir.');
  });

  test('menu complet : plus rien à annoncer, la phrase sur la collation prend le relais', () => {
    expect(phrasesMenu({ ...T, restants: [] }).suite).toBeNull();
  });

  test('les libellés des gestes', () => {
    expect(TEXTES_MENU.choisir).toBe('Choisir');
    expect(TEXTES_MENU.changer).toBe('Changer');
    expect(TEXTES_MENU.changerDAvis).toBe('Changer d’avis');
    expect(TEXTES_MENU.auMenu).toBe('Au menu');
  });

  // Le libellé du bouton reste court — il tient sur une ligne à 320 px — et c'est la précision,
  // lue par un lecteur d'écran, qui nomme le repas. L'état se dit à part, en clair.
  test('le geste de la fiche : court à l’œil, précis à l’oreille', () => {
    expect(gesteDuMenu('midi', false)).toEqual({
      etat: null,
      action: 'Mettre au menu',
      precision: 'Mettre au menu de ce déjeuner',
    });
    expect(gesteDuMenu('soir', true)).toEqual({
      etat: 'Au menu de ce dîner',
      action: 'Retirer du menu',
      precision: 'Retirer du menu de ce dîner',
    });
    expect(gesteDuMenu('matin', false).precision).toBe('Mettre au menu de ce petit-déjeuner');
    expect(gesteDuMenu('matin', false).action.length).toBeLessThanOrEqual(16);
  });
});

describe('les textes de la carte du menu', () => {
  test('l’introduction dit le repère et les deux gestes', () => {
    const intro = introMenu(2100);
    expect(intro).toContain(`${kcal(2100)} kcal`);
    // Espaces insécables : à 320 px, le guillemet ouvrant restait seul en bout de ligne.
    expect(intro).toContain('«\u00a0Choisir\u00a0»');
    expect(intro).toContain('«\u00a0Changer\u00a0»');
  });

  test('un plat se résume en une ligne : sa part, et ce qu’elle apporte', () => {
    expect(ligneDuPlat(PART)).toBe('1,5 portion · 690 kcal · 52 g de protéines');
    expect(ligneDuPlat({ ...PART, portions: 2, totalKcal: 1280 })).toBe(
      `2 portions · ${kcal(1280)} kcal · 52 g de protéines`,
    );
  });

  test('la collation : ce que les trois repas laissent', () => {
    expect(phraseCollation(210)).toBe(
      'Ces trois repas couvrent environ 90\u00a0% de votre journée. Il reste 210 kcal pour une collation : un fruit, un yaourt, une poignée d’amandes. Rien à calculer.',
    );
  });
});

describe('garder une recette', () => {
  test('le bouton est court, son nom complet, et l’état se lit sans la couleur', () => {
    expect(TEXTES_FAVORIS.garder).toBe('Garder cette recette');
    expect(TEXTES_FAVORIS.action).toBe('Garder');
    expect(TEXTES_FAVORIS.gardee).toBe('Gardée');
    expect(TEXTES_FAVORIS.filtre).toBe('Mes recettes');
    expect(TEXTES_FAVORIS.action).not.toBe(TEXTES_FAVORIS.gardee);
  });
});

describe('ce que les gestes disent à qui ne voit pas l’écran', () => {
  test('chaque geste du menu nomme le plat', () => {
    expect(TEXTES_MENU.precisions.choisir('Chili con carne')).toBe(
      'mettre « Chili con carne » au menu',
    );
    expect(TEXTES_MENU.precisions.changer('Chili con carne')).toBe(
      'proposer un autre plat à la place de « Chili con carne »',
    );
    expect(TEXTES_MENU.precisions.changerDAvis('Chili con carne')).toBe(
      'retirer « Chili con carne » du menu',
    );
  });

  test('le choix du repas a un nom', () => {
    expect(TEXTES_PART.quelRepas).toBe('Pour quel repas');
  });
});

describe('les quantités ajustées', () => {
  test('la recette d’origine s’accorde : « 1 portion », « 4 portions »', () => {
    // Depuis que la fiche s'ouvre sur la part du lecteur, cette phrase s'affiche d'emblée sur un
    // petit-déjeuner écrit pour une personne. « prévue pour 1 portions » s'y lisait.
    expect(phraseAjustee(1)).toBe(
      'Quantités ajustées depuis la recette d’origine, prévue pour 1 portion.',
    );
    expect(phraseAjustee(4)).toBe(
      'Quantités ajustées depuis la recette d’origine, prévue pour 4 portions.',
    );
  });
});

describe('la collation, quand un repas n’a pas de recette', () => {
  const m = metriques();

  test('un repas sans plat retenu ni proposition est « sans recette »', () => {
    const sansMatin = ESSAI.filter((plat) => plat.slot !== 'matin');
    expect(repasSansRecette(buildRecipeSuggestions(m, 'maintien', sansMatin))).toEqual(['matin']);
    expect(repasSansRecette(buildRecipeSuggestions(m, 'maintien', ESSAI))).toEqual([]);
    expect(
      repasSansRecette(
        buildRecipeSuggestions(m, 'maintien', ESSAI, { retenus: { midi: 'chili' } }),
      ),
    ).toEqual([]);
  });

  test('la phrase ne compte pas trois repas quand nos recettes n’en couvrent que deux', () => {
    expect(phraseCollation(261)).toStartWith('Ces trois repas couvrent environ 90\u00a0%');
    expect(phraseCollation(261, [])).toBe(phraseCollation(261));
    expect(phraseCollation(261, ['matin'])).toBe(
      'Avec votre petit-déjeuner, ces repas couvrent environ 90\u00a0% de votre journée. Il reste 261 kcal pour une collation : un fruit, un yaourt, une poignée d’amandes. Rien à calculer.',
    );
    expect(phraseCollation(261, ['matin', 'soir'])).toStartWith(
      'Avec votre petit-déjeuner et votre dîner, ces repas couvrent',
    );
  });
});
