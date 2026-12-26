/**
 * Modifier les données enregistrées sans en perdre.
 *
 * `storage.ts` sait lire et écrire une clé. Ce module porte ce qui se passe **entre** les deux : il
 * relit avant de modifier, dit si l'écriture a abouti, et rend ce que l'écran doit afficher.
 *
 * Tout cela vivait dans `ProfileProvider`, qui modifiait sa copie en mémoire puis l'écrivait
 * par-dessus le stockage. Deux onglets ouverts suffisaient à perdre une pesée, et rien ne pouvait
 * le vérifier : le code était dans un composant, le seul endroit que les tests n'atteignent pas.
 */

import { isWeightStale } from './date';
import {
  clearProfile,
  datePoids,
  ecrireCle,
  effacerCle,
  LU_KEY,
  lireCle,
  loadProfile,
  loadSuivi,
  PROFILE_KEY,
  PROFILE_VERSION,
  type ProfileInput,
  SECOURS_KEY,
  type StoredProfile,
  SUIVI_KEY,
  saveLu,
  saveProfile,
  saveSuivi,
} from './storage';
import { ajouterPesee, type Pesee, retirerPesee } from './suivi';

export interface EcritureProfil {
  /** faux : le profil ne vaut que pour la session en cours */
  ecrit: boolean;
  profil: StoredProfile;
}

/**
 * Écrit un profil et rend celui à afficher.
 *
 * Quand l'écriture échoue, c'est le profil demandé et non celui du stockage : relire rendrait
 * `null`, et quelqu'un dont le navigateur bloque le stockage remplirait le formulaire pour arriver
 * sur un écran vide. Il a droit à ses chiffres, et à l'avertissement qui va avec.
 */
function ecrireProfil(champs: ProfileInput, now: Date): EcritureProfil {
  const ecrit = saveProfile(champs, now);
  const relu = ecrit ? loadProfile() : null;
  return {
    ecrit,
    profil: relu ?? { v: PROFILE_VERSION, ...champs, updatedAt: now.toISOString() },
  };
}

/**
 * Enregistre le formulaire du profil.
 *
 * Le formulaire vide le champ d'un poids périmé : un poids identique n'est donc « le même » que si
 * l'ancien était encore frais. Sinon il vient d'être retapé, et il date d'aujourd'hui.
 */
export function enregistrerProfil(champs: ProfileInput, now: Date = new Date()): EcritureProfil {
  const avant = loadProfile();
  const inchange =
    avant !== null && avant.poids === champs.poids && !isWeightStale(datePoids(avant), now);
  return ecrireProfil({ ...champs, poidsLe: inchange ? datePoids(avant) : now.toISOString() }, now);
}

/**
 * Change l'objectif ou les filtres, sans toucher à l'âge du poids.
 *
 * `session` est le profil que le stockage a refusé, s'il y en a un : il prime, sans quoi l'ancien
 * reviendrait à l'écran. Sinon le stockage fait foi, un autre onglet ayant pu l'avancer.
 */
export function modifierProfil(
  session: StoredProfile | null,
  changement: Partial<Pick<ProfileInput, 'goal' | 'excluded'>>,
  now: Date = new Date(),
): EcritureProfil | null {
  const base = session ?? loadProfile();
  if (!base) return null;
  const { v: _v, updatedAt: _updatedAt, ...champs } = base;
  return ecrireProfil({ ...champs, ...changement, poidsLe: datePoids(base) }, now);
}

export interface EcriturePesees {
  ecrit: boolean;
  /** ce qui est réellement enregistré, donc ce qui survivra au prochain lancement */
  pesees: Pesee[];
  profil: StoredProfile | null;
}

/**
 * Enregistre une pesée, et fige le poids de départ si c'est la première.
 *
 * Le poids de départ ne se déduit pas de l'historique : la première pesée en sortirait, mais elle
 * change dès qu'on supprime une entrée, et le chemin que le cadran affiche reculerait sans que rien
 * ne se soit passé sur la balance. Il est donc écrit une fois, à partir de ce que le métier a
 * retenu — une saisie aberrante qu'il a écartée ne doit pas devenir un point de départ.
 *
 * L'horodatage d'origine du profil est réécrit tel quel : une pesée ne modifie pas le profil, et
 * l'écran d'ouverture n'a pas à croire le contraire.
 *
 * L'échec du poids de départ n'est pas remonté, et c'est délibéré : l'écran retombe alors sur la
 * première pesée de l'historique (voir `PoidsScreen`), qui vaut la même chose à cet instant.
 */
export function enregistrerPesee(pesee: Pesee): EcriturePesees {
  const avant = loadSuivi();
  const apres = ajouterPesee(avant, pesee);
  const ecrit = saveSuivi(apres);

  const profil = loadProfile();
  if (ecrit && profil && profil.poidsDepart === undefined && !avant.length && apres.length) {
    const { v: _v, updatedAt, ...champs } = profil;
    saveProfile({ ...champs, poidsDepart: apres[0].poids }, new Date(updatedAt));
  }
  return { ecrit, pesees: loadSuivi(), profil: loadProfile() };
}

export function supprimerPesee(date: string): EcriturePesees {
  const ecrit = saveSuivi(retirerPesee(loadSuivi(), date));
  return { ecrit, pesees: loadSuivi(), profil: loadProfile() };
}

/**
 * Remplace les données par celles d'une sauvegarde : tout, ou rien.
 *
 * Trois clés s'écrivent l'une après l'autre, et le quota peut céder entre deux. S'arrêter là
 * laisserait le profil du fichier sur les pesées d'avant ; l'état d'origine est donc remis, et
 * l'appelant sait qu'il ne doit pas annoncer une réussite.
 *
 * Le poids garde l'âge qu'il avait dans le fichier : restaurer n'est pas se peser.
 */
export function restaurerDonnees(
  sauvegarde: { profil: StoredProfile | null; pesees: Pesee[]; lu: string[] },
  now: Date = new Date(),
): boolean {
  const avant = [PROFILE_KEY, SUIVI_KEY, LU_KEY].map((cle) => [cle, lireCle(cle)] as const);

  const { profil, pesees, lu } = sauvegarde;
  const reussi =
    (profil === null || ecrireProfilRestaure(profil, now)) && saveSuivi(pesees) && saveLu(lu);

  if (!reussi) {
    for (const [cle, valeur] of avant) {
      if (valeur === null) effacerCle(cle);
      else ecrireCle(cle, valeur);
    }
  }
  return reussi;
}

function ecrireProfilRestaure(profil: StoredProfile, now: Date): boolean {
  const { v: _v, updatedAt: _updatedAt, ...champs } = profil;
  return saveProfile({ ...champs, poidsLe: datePoids(profil) }, now);
}

/**
 * « Tout effacer » : le profil, les pesées, et les copies de secours.
 *
 * Les clés sont retirées et non vidées par `saveSuivi([])`, qui mettrait de côté un historique
 * illisible — soit une donnée de santé conservée par le bouton qui promet de l'effacer. Le cours,
 * lui, reste : c'est une lecture, pas une donnée personnelle.
 */
export function effacerDonnees(): boolean {
  return [clearProfile(), effacerCle(SUIVI_KEY), effacerCle(SECOURS_KEY)].every(Boolean);
}
