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

import type { Metrics } from './calc';
import { ETAT_VIDE } from './constants';
import { fmtPortions, kcal } from './format';
import { type Apport, apportPour, budgetDuRepas, type CleRepas, REPAS, type Slot } from './recipes';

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
