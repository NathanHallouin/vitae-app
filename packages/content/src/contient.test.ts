/**
 * Ce qu'une recette déclare contenir correspond-il à ses ingrédients ?
 *
 * Les filtres — « sans laitages », « sans porc », « végétarien » — ne lisent pas les ingrédients :
 * ils lisent `contient`, que l'auteur de la recette remplit à la main dans le frontmatter. Un oubli
 * ne casse rien et ne se voit nulle part : la recette sort simplement sous un filtre qui aurait dû
 * l'écarter. C'est arrivé — le steak haché à la purée de brocolis annonçait du parmesan et une
 * noisette de beurre dans ses ingrédients, et rien dans ses déclarations.
 *
 * Pour qui évite un aliment par goût, c'est une gêne. Pour qui l'évite par intolérance, c'est la
 * seule promesse du filtre. Ce test relit donc les soixante-deux listes d'ingrédients à la
 * recherche des mots qui trahissent une famille, et exige la déclaration.
 *
 * Il est volontairement à sens unique : un mot trouvé exige la déclaration, mais une déclaration
 * sans mot trouvé passe. Déclarer à tort écarte une recette qui aurait pu sortir ; oublier de
 * déclarer en sert une qu'il fallait écarter. Seule la seconde faute coûte.
 *
 * `bun test`
 */

import { describe, expect, test } from 'bun:test';
import type { Ingredient } from '@vitae/core/recipes';
import { platsMaison } from './index';
import { RECETTES } from './recettes.generated';
import { aplatir } from './recherche';

/**
 * Les mots qui trahissent une famille, mis à plat comme la recherche — sans accent ni ligature.
 *
 * Singulier et pluriel se confondent : le mot est cherché entier, suivi d'un « s » ou d'un « x »
 * facultatif. La liste ne prétend pas couvrir la cuisine entière, seulement ce que ce catalogue
 * emploie et ses voisins probables ; un ingrédient nouveau d'une famille connue s'y ajoute.
 */
const MOTS: Record<Ingredient, string[]> = {
  laitier: [
    'lait',
    'yaourt',
    'skyr',
    'fromage',
    'beurre',
    'creme',
    'parmesan',
    'feta',
    'ricotta',
    'halloumi',
    'chevre',
    'mozzarella',
    'comte',
    'emmental',
    'gruyere',
    'mascarpone',
    'kefir',
    'petit suisse',
    'faisselle',
    'cheddar',
    'roquefort',
  ],
  oeufs: ['oeuf', 'mayonnaise'],
  poisson: [
    'saumon',
    'thon',
    'cabillaud',
    'colin',
    'lieu',
    'maquereau',
    'sardine',
    'crevette',
    'anchois',
    'truite',
    'merlu',
    'dorade',
    'moule',
    'poisson',
    'surimi',
    'haddock',
  ],
  porc: ['porc', 'jambon', 'lardon', 'lard', 'bacon', 'chorizo', 'saucisse', 'saucisson'],
  viande: [
    'poulet',
    'dinde',
    'boeuf',
    'veau',
    'agneau',
    'porc',
    'jambon',
    'lardon',
    'lard',
    'bacon',
    'chorizo',
    'saucisse',
    'canard',
    'steak',
    'bavette',
    'rumsteck',
    'paleron',
    'escalope',
  ],
};

/**
 * Les faux amis : un ingrédient qui porte le mot sans être de la famille.
 *
 * Chaque entrée dit pourquoi, et un test plus bas vérifie qu'elle sert encore : une exception dont
 * l'ingrédient a quitté le catalogue ne protège plus rien, et masquerait un vrai oubli le jour où
 * la même tournure désignerait autre chose.
 */
const FAUX_AMIS: { famille: Ingredient; fragment: string; pourquoi: string }[] = [
  { famille: 'laitier', fragment: 'lait de coco', pourquoi: 'un lait végétal' },
  { famille: 'laitier', fragment: 'beurre de cacahuete', pourquoi: 'une purée d’arachides' },
];

/** Le mot entier, pluriel compris : « lait » ne doit pas se trouver dans « laitue ». */
function contientLeMot(texte: string, mot: string): boolean {
  return new RegExp(`(^|[^a-z])${mot}[sx]?([^a-z]|$)`).test(texte);
}

function fauxAmi(famille: Ingredient, ligne: string): boolean {
  return FAUX_AMIS.some((f) => f.famille === famille && ligne.includes(f.fragment));
}

/** Les familles que les ingrédients d'une recette trahissent, avec la ligne qui en témoigne. */
function famillesTrouvees(ingredients: string[]): Map<Ingredient, string> {
  const trouvees = new Map<Ingredient, string>();
  for (const brut of ingredients) {
    const ligne = aplatir(brut);
    for (const famille of Object.keys(MOTS) as Ingredient[]) {
      if (trouvees.has(famille) || fauxAmi(famille, ligne)) continue;
      if (MOTS[famille].some((mot) => contientLeMot(ligne, mot))) trouvees.set(famille, brut);
    }
  }
  return trouvees;
}

describe('déclarations d’ingrédients', () => {
  test('toute famille trahie par un ingrédient est déclarée', () => {
    const declare = new Map(platsMaison().map((p) => [p.slug, p.contient]));
    const oublis: string[] = [];

    for (const r of RECETTES) {
      for (const [famille, ligne] of famillesTrouvees(r.ingredients)) {
        if (!declare.get(r.slug)?.includes(famille)) {
          oublis.push(`${r.slug} : « ${ligne} » sans déclarer ${famille}`);
        }
      }
    }
    expect(oublis).toEqual([]);
  });

  test('le catalogue et « Manger » lisent les mêmes déclarations', () => {
    /**
     * Deux écrans appliquent les filtres, sur deux lectures de `contient` : le catalogue lit le
     * frontmatter tel quel, « Manger » le lit complété par ce que la base implique — une recette
     * dont la base est le porc contient du porc sans avoir à le dire. Tant que le frontmatter le
     * redit quand même, les deux s'accordent ; le jour où une recette s'en remet à sa base, elle
     * sortirait sous « sans porc » dans le catalogue et pas sur « Manger ».
     */
    const complet = new Map(platsMaison().map((p) => [p.slug, [...p.contient].sort()]));
    const ecarts = RECETTES.filter(
      (r) => [...r.contient].sort().join() !== complet.get(r.slug)?.join(),
    ).map((r) => `${r.slug} : déclare [${r.contient}], sa base implique [${complet.get(r.slug)}]`);
    expect(ecarts).toEqual([]);
  });

  test('le motif attrape ce qu’il doit, et rien de plus', () => {
    expect([...famillesTrouvees(['30 g de parmesan râpé']).keys()]).toEqual(['laitier']);
    expect([...famillesTrouvees(['2 œufs']).keys()]).toEqual(['oeufs']);
    expect([...famillesTrouvees(['150 g de lardons fumés']).keys()].sort()).toEqual([
      'porc',
      'viande',
    ]);
    // « bœuf » contient « œuf », « laitue » contient « lait » : ni l'un ni l'autre ne compte.
    expect([...famillesTrouvees(['600 g de bœuf haché à 5 %']).keys()]).toEqual(['viande']);
    expect([...famillesTrouvees(['1 cœur de laitue']).keys()]).toEqual([]);
    expect([...famillesTrouvees(['20 cl de lait de coco']).keys()]).toEqual([]);
  });

  test('la liste de faux amis reste courte, et chaque entrée porte encore', () => {
    expect(FAUX_AMIS.length).toBeLessThanOrEqual(6);
    const lignes = RECETTES.flatMap((r) => r.ingredients.map(aplatir));
    for (const f of FAUX_AMIS) {
      expect(`${f.fragment} : ${lignes.some((l) => l.includes(f.fragment))}`).toBe(
        `${f.fragment} : true`,
      );
    }
  });
});
