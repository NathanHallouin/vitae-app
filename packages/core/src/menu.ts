/**
 * La part d'un repas, et les mots pour la dire.
 *
 * L'application sait combien manger dans la journée, et le moteur de suggestions sait répartir ce
 * total entre trois repas. Ce module pose la question à l'envers, pour une recette donnée : *de ce
 * plat-ci, combien pour mon déjeuner ?* C'est ce que la fiche d'une recette affiche à qui a un
 * profil, et c'est le même calcul que « Manger » — `apportPour`, dans `recipes.ts` —, pas un second.
 *
 * Les copies sont ici, comme toutes celles du métier : elles se corrigent et se testent sans écran.
 */

import { buildMacros, type Metrics } from './calc';
import { ETAT_VIDE } from './constants';
import { fmtPortions, kcal } from './format';
import {
  type Apport,
  apportPour,
  budgetDuRepas,
  type CleRepas,
  type Exclusion,
  type MealSuggestions,
  REPAS,
  type Recipe,
  respecteExclusions,
  type Slot,
} from './recipes';
import type { ChoixDuJour } from './storage';

/** Ce qu'un plat apporte à un repas précis de la journée. */
export interface Part extends Apport {
  repas: CleRepas;
  /** le budget calorique de ce repas */
  budget: number;
}

export function partDuRepas(
  plat: { kcal: number; prot: number },
  m: Metrics,
  repas: CleRepas,
): Part {
  const budget = budgetDuRepas(m, repas);
  return { repas, budget, ...apportPour(plat, budget) };
}

/**
 * Les repas auxquels une recette se prête, dans l'ordre de la journée.
 *
 * Un plat a deux réponses, et elles diffèrent : le déjeuner pèse 35 % de la journée, le dîner 30.
 * C'est pourquoi la fiche d'un plat laisse choisir, et pas celle d'un porridge.
 */
export function repasPossibles(slot: Slot): CleRepas[] {
  return REPAS.filter((r) => r.slot === slot).map((r) => r.cle);
}

/**
 * Le repas désigné par l'adresse d'une fiche (`?repas=soir`), ramené à ce qui a un sens.
 *
 * Une adresse se tape, se tronque et se recopie : tout ce qui ne désigne pas un repas de ce moment
 * de la journée — une valeur inconnue, un paramètre répété, un « soir » sur une recette du matin —
 * retombe sur le premier repas possible plutôt que d'afficher une part absurde.
 */
export function lireRepas(valeur: unknown, slot: Slot): CleRepas {
  const possibles = repasPossibles(slot);
  return possibles.find((cle) => cle === valeur) ?? possibles[0];
}

/**
 * Le nombre de portions sur lequel le sélecteur de la fiche démarre.
 *
 * Celui de la recette, sauf s'il est plus petit que la part de son lecteur : une recette pour une
 * personne dont il faudrait une portion et demie démarre à une et demie, sans quoi les quantités
 * affichées ne suffiraient pas au repas qu'on vient d'annoncer. Dans l'autre sens on ne touche à
 * rien — un chili se cuisine pour quatre même quand on en mange une part.
 */
export function portionsDeDepart(portionsRecette: number, part: Part | null): number {
  return part ? Math.max(portionsRecette, part.portions) : portionsRecette;
}

export const TEXTES_PART = {
  titre: 'Votre part',
  /** le sélecteur de la fiche ; il demandait « pour combien de personnes ? », ce qui ne se dit pas d'une portion et demie */
  portions: 'Combien de portions ?',
  /** sans profil : ce que la carte dirait, et le chemin pour l'obtenir */
  invitation:
    'Quatre questions, et cette recette vous dira combien de portions prendre pour tomber sur vos repères.',
  action: ETAT_VIDE.action,
  /** le nom du groupe « Déjeuner / Dîner », pour qui ne voit pas qu'il s'agit d'un choix */
  quelRepas: 'Pour quel repas',
} as const;

/** Le nom d'un repas au milieu d'une phrase : « votre déjeuner », sans capitale. */
const NOM_COURANT: Record<CleRepas, string> = {
  matin: 'petit-déjeuner',
  midi: 'déjeuner',
  soir: 'dîner',
};

export function nomDuRepas(cle: CleRepas): string {
  return NOM_COURANT[cle];
}

/** « 1,5 portion », « 2 portions » : en français le pluriel commence à deux. */
export function enPortions(n: number): string {
  return `${fmtPortions(n)} portion${n >= 2 ? 's' : ''}`;
}

/**
 * Sous le sélecteur de portions, dès qu'il s'écarte de la recette telle qu'elle est écrite.
 *
 * Accordée : depuis que la fiche s'ouvre sur la part de son lecteur, la phrase s'affiche d'emblée
 * sur un petit-déjeuner écrit pour une personne, et « prévue pour 1 portions » s'y lisait.
 */
export function phraseAjustee(portionsRecette: number): string {
  return `Quantités ajustées depuis la recette d’origine, prévue pour ${enPortions(portionsRecette)}.`;
}

/** Ce qu'il manque à un repas, et de quoi le combler sans se resservir. */
export function phraseManque(missingKcal: number): string | null {
  if (missingKcal <= 0) return null;
  return `Il manquera ${kcal(missingKcal)} kcal pour le repère de ce repas : ajoutez du pain, du riz ou un laitage plutôt qu’une portion de plus.`;
}

/** Les trois lignes de la carte « Votre part ». */
export function phrasesPart(part: Part): { repas: string; apport: string; manque: string | null } {
  return {
    repas: `Pour votre ${nomDuRepas(part.repas)} : ${enPortions(part.portions)}`,
    apport: `${kcal(part.totalKcal)} kcal sur environ ${kcal(part.budget)} · ${part.totalProt} g de protéines`,
    manque: phraseManque(part.missingKcal),
  };
}

/**
 * Ce qui reste d'un menu enregistré, une fois confronté au catalogue et aux filtres du moment.
 *
 * Trois cas libèrent un plat, et eux seuls :
 *
 * — **un filtre d'ingrédients l'écarte.** Cocher « sans poisson » est une déclaration plus forte
 *   qu'avoir retenu le saumon ce matin ; garder le saumon au menu la contredirait à l'écran ;
 * — **la recette a disparu** du catalogue, ou n'a jamais existé — une adresse recopiée de travers ;
 * — **le moment ne correspond pas au repas** : un porridge au dîner ne se lit pas.
 *
 * Ce qui ne le libère pas, et c'est voulu : le plancher de densité protéique et la règle de
 * variété. Ce sont des garde-fous sur ce que l'application *propose* ; ils n'interdisent pas ce
 * qu'on *choisit*. Un plat retenu reste donc au menu même s'il n'aurait pas été proposé, et après
 * un changement d'objectif.
 */
export function choixValides(
  choix: ChoixDuJour,
  plats: Recipe[],
  excluded: Exclusion[],
): ChoixDuJour {
  const valides: ChoixDuJour = {};
  for (const { cle, slot } of REPAS) {
    const plat = plats.find((p) => p.slug === choix[cle]);
    if (plat && plat.slot === slot && respecteExclusions(plat.contient, excluded)) {
      valides[cle] = plat.slug;
    }
  }
  return valides;
}

/** Ce que les plats retenus apportent, face aux repères de la journée. */
export interface TotalMenu {
  kcal: number;
  prot: number;
  /** le repère de calories de la page « Manger » */
  cibleKcal: number;
  /** son repère de protéines, en grammes */
  cibleProt: number;
  /**
   * Les repas qui restent à choisir, dans l'ordre de la journée.
   *
   * Un repas sans plat retenu **et** sans proposition n'en est pas : avec « sans laitages » et
   * « sans œufs », aucun petit-déjeuner ne passe, et la carte du repas le dit déjà. Annoncer en
   * dessous qu'il « reste à choisir » demandait l'impossible, et retenait indéfiniment la phrase
   * de la collation qui prend la suite d'un menu complet.
   */
  restants: CleRepas[];
}

/**
 * Le total du menu, ou `null` tant que rien n'est retenu.
 *
 * `null` et non un total à zéro : « 0 kcal sur 2 100 » se lirait comme un compteur qui attend
 * d'être rempli, et c'est précisément ce que cet écran n'est pas. Le total n'existe que pour dire
 * où mène ce qu'on vient de choisir.
 */
export function totalDuMenu(repas: MealSuggestions[], m: Metrics): TotalMenu | null {
  const retenus = repas.flatMap((r) => (r.retenu ? [r.retenu] : []));
  if (retenus.length === 0) return null;

  // Les couleurs ne servent qu'à l'affichage de la répartition ; seuls les grammes comptent ici.
  const [proteines] = buildMacros(m, { prot: '', fat: '', carb: '' });
  return {
    kcal: retenus.reduce((somme, r) => somme + r.totalKcal, 0),
    prot: retenus.reduce((somme, r) => somme + r.totalProt, 0),
    cibleKcal: m.target,
    cibleProt: proteines.grams,
    restants: repas.filter((r) => !r.retenu && r.recipes.length > 0).map((r) => r.cle),
  };
}

/** « le petit-déjeuner et le dîner », « le déjeuner » : une énumération française de un à trois termes. */
function enumerer(termes: string[]): string {
  if (termes.length <= 1) return termes.join('');
  return `${termes.slice(0, -1).join(', ')} et ${termes[termes.length - 1]}`;
}

/**
 * Le total du menu, en une phrase, et ce qu'il reste à choisir.
 *
 * Une phrase et non une jauge. Une barre qui se remplit au fil des choix dirait « il vous reste
 * tant à manger », et ferait de l'écran un compteur de calories ; la phrase dit seulement ce que
 * ce menu-là représente, face à un repère qui reste un ordre de grandeur.
 */
export function phrasesMenu(total: TotalMenu): { total: string; suite: string | null } {
  return {
    total: `Votre menu : ${kcal(total.kcal)} kcal sur ${kcal(total.cibleKcal)}, ${total.prot} g de protéines sur ${total.cibleProt}.`,
    suite: total.restants.length
      ? `Il reste ${enumerer(total.restants.map((cle) => `le ${nomDuRepas(cle)}`))} à choisir.`
      : null,
  };
}

export const TEXTES_MENU = {
  titre: 'Votre menu du jour',
  choisir: 'Choisir',
  changer: 'Changer',
  changerDAvis: 'Changer d’avis',
  auMenu: 'Au menu',
  /**
   * Ce que chaque geste dit à qui ne voit pas la carte où il se trouve : trois boutons « Choisir »
   * à la suite ne se distinguent, pour un lecteur d'écran, que par le plat qu'ils nomment.
   */
  precisions: {
    choisir: (titre: string) => `mettre « ${titre} » au menu`,
    changer: (titre: string) => `proposer un autre plat à la place de « ${titre} »`,
    changerDAvis: (titre: string) => `retirer « ${titre} » du menu`,
  },
  /** sur la fiche d'une recette que les filtres écartent : le bouton n'y est pas, et on dit pourquoi */
  horsFiltres:
    'Vos filtres d’ingrédients écartent cette recette : elle ne peut pas aller à votre menu.',
} as const;

/**
 * Un plat en une ligne : la part pour ce repas, et ce qu'elle apporte.
 *
 * La carte donnait les valeurs « par portion » puis, sur une seconde ligne, « comptez une portion
 * et demie, soit… » — deux lignes dont la première ne servait qu'à calculer la seconde de tête.
 * Seule compte la part : c'est elle qu'on mange, et c'est elle que le total du menu additionne.
 */
export function ligneDuPlat(apport: Apport): string {
  return `${enPortions(apport.portions)} · ${kcal(apport.totalKcal)} kcal · ${apport.totalProt} g de protéines`;
}

/**
 * Ce que la carte du menu dit avant de proposer quoi que ce soit.
 *
 * Les espaces des guillemets et du point-virgule sont insécables : sur un téléphone étroit, le
 * guillemet ouvrant finissait seul en bout de ligne.
 */
export function introMenu(cible: number): string {
  return `Nos recettes, tirées chaque jour pour tomber près de vos ${kcal(cible)} kcal et de vos besoins en protéines, sans servir deux fois le même ingrédient dans la journée. «\u00a0Choisir\u00a0» met un plat à votre menu d’aujourd’hui\u00a0; «\u00a0Changer\u00a0» en propose un autre.`;
}

/**
 * Les repas pour lesquels il n'y a ni plat retenu ni proposition : les filtres n'y laissent rien.
 *
 * C'est l'envers de `TotalMenu.restants`, et la même lecture : un repas sans recette n'est ni
 * « à choisir », ni couvert par ce que l'écran montre.
 */
export function repasSansRecette(repas: MealSuggestions[]): CleRepas[] {
  return repas.filter((r) => !r.retenu && r.recipes.length === 0).map((r) => r.cle);
}

/**
 * Ce que les trois repas laissent de côté, et pourquoi il n'y a pas de recette pour cela.
 *
 * `sansRecette` nomme les repas que les filtres ont vidés. « Ces trois repas » sous deux cartes
 * pleines et une qui dit qu'aucune recette ne passe comptait un repas que l'écran ne propose pas :
 * la phrase le rend alors à son lecteur — « avec votre petit-déjeuner ». Les 90 % restent vrais,
 * ce sont ceux des trois budgets.
 */
export function phraseCollation(reste: number, sansRecette: CleRepas[] = []): string {
  const aCote =
    sansRecette.length > 0 && sansRecette.length < REPAS.length
      ? `Avec ${enumerer(sansRecette.map((cle) => `votre ${nomDuRepas(cle)}`))}, ces repas couvrent`
      : 'Ces trois repas couvrent';
  return `${aCote} environ 90\u00a0% de votre journée. Il reste ${kcal(reste)} kcal pour une collation : un fruit, un yaourt, une poignée d’amandes. Rien à calculer.`;
}

/**
 * Le geste de la fiche : mettre la recette au menu du repas affiché, ou l'en retirer.
 *
 * Trois textes et non un : « Mettre au menu de ce petit-déjeuner » ne tient pas sur un bouton à
 * 320 px, où il finirait coupé d'une ellipse. Le bouton dit donc le geste, la carte dit déjà le
 * repas juste au-dessus, et la précision redonne le tout à qui n'a que le bouton — un lecteur
 * d'écran qui parcourt les contrôles de la page.
 */
export function gesteDuMenu(
  repas: CleRepas,
  auMenu: boolean,
): { etat: string | null; action: string; precision: string } {
  const ce = `ce ${nomDuRepas(repas)}`;
  return auMenu
    ? {
        etat: `${TEXTES_MENU.auMenu} de ${ce}`,
        action: 'Retirer du menu',
        precision: `Retirer du menu de ${ce}`,
      }
    : { etat: null, action: 'Mettre au menu', precision: `Mettre au menu de ${ce}` };
}

/**
 * Garder une recette.
 *
 * « Garder » et non « favori » : le mot dit le geste, et ne demande pas de classer ce qu'on aime.
 * Le bouton porte son nom complet pour qui ne voit que lui ; à l'œil il est court, et l'état se lit
 * dans le mot — « Gardée » — autant que dans la couleur.
 */
export const TEXTES_FAVORIS = {
  garder: 'Garder cette recette',
  action: 'Garder',
  gardee: 'Gardée',
  filtre: 'Mes recettes',
} as const;
