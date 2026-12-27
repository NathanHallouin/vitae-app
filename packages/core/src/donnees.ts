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

import { type Article, type Coche, estCoche } from './courses';
import { isWeightStale, todayISO } from './date';
import type { CleRepas } from './recipes';
import {
  type ChoixDuJour,
  COURSES_KEY,
  type Courses,
  clearProfile,
  datePoids,
  ecrireCle,
  effacerCle,
  FAVORIS_KEY,
  LU_KEY,
  lireCle,
  loadCourses,
  loadFavoris,
  loadMenu,
  loadProfile,
  loadSuivi,
  MENU_KEY,
  PROFILE_KEY,
  PROFILE_VERSION,
  type ProfileInput,
  SECOURS_KEY,
  type StoredProfile,
  SUIVI_KEY,
  saveCourses,
  saveFavoris,
  saveLu,
  saveMenu,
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
 * change dès qu'on supprime une entrée, et le chemin que la jauge affiche reculerait sans que rien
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
 * Quatre clés s'écrivent l'une après l'autre, et le quota peut céder entre deux. S'arrêter là
 * laisserait le profil du fichier sur les pesées d'avant ; l'état d'origine est donc remis, et
 * l'appelant sait qu'il ne doit pas annoncer une réussite.
 *
 * Le poids garde l'âge qu'il avait dans le fichier : restaurer n'est pas se peser.
 *
 * Les recettes gardées sont remplacées comme le reste quand le fichier les porte — restaurer rend
 * l'état du fichier, pas un mélange des deux. Un fichier écrit avant qu'elles n'existent ne les
 * porte pas (`favoris: null`) : celles de l'appareil restent alors en place. Les vider au nom d'un
 * fichier qui n'en dit rien effaçait sans prévenir ce que personne n'avait demandé d'effacer.
 *
 * Le menu du jour et la liste de courses n'y sont pas — ils ne valent que quelques jours, et un
 * fichier rangé depuis trois mois n'a rien à en dire.
 */
export function restaurerDonnees(
  sauvegarde: {
    profil: StoredProfile | null;
    pesees: Pesee[];
    lu: string[];
    favoris: string[] | null;
  },
  now: Date = new Date(),
): boolean {
  const avant = [PROFILE_KEY, SUIVI_KEY, LU_KEY, FAVORIS_KEY].map(
    (cle) => [cle, lireCle(cle)] as const,
  );

  const { profil, pesees, lu, favoris } = sauvegarde;
  const reussi =
    (profil === null || ecrireProfilRestaure(profil, now)) &&
    saveSuivi(pesees) &&
    saveLu(lu) &&
    (favoris === null || saveFavoris(favoris));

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

export interface EcritureMenu {
  /** faux : le choix ne vaut que pour la session en cours */
  ecrit: boolean;
  /** le menu à afficher : celui du stockage, ou celui qu'on voulait écrire s'il a refusé */
  choix: ChoixDuJour;
}

/**
 * Écrit le menu du jour et rend celui à afficher.
 *
 * Même règle que pour le profil : quand le stockage refuse, c'est le menu demandé qui est rendu,
 * et non celui d'avant. Quelqu'un dont le navigateur bloque le stockage a le droit de composer sa
 * journée ; elle ne survivra simplement pas à la fermeture de l'onglet.
 */
function ecrireMenu(choix: ChoixDuJour, aujourdhui: string): EcritureMenu {
  const ecrit = saveMenu(choix, aujourdhui);
  return { ecrit, choix: ecrit ? loadMenu(aujourdhui) : choix };
}

/**
 * Retient un plat pour un repas d'aujourd'hui ; un plat déjà retenu pour ce repas est remplacé.
 *
 * Le menu est relu avant d'être modifié — un autre onglet a pu choisir le dîner pendant qu'on
 * regardait le déjeuner —, et relu **pour aujourd'hui** : les repas d'un menu d'hier ne s'héritent
 * pas, ils sont écrasés par la première écriture du jour.
 *
 * `session` est le menu d'aujourd'hui que le stockage a refusé, s'il y en a un : il prime, comme
 * le profil de session dans `modifierProfil`. Relire un stockage resté vide ferait oublier le
 * déjeuner au moment de choisir le dîner.
 */
export function choisirPlat(
  repas: CleRepas,
  slug: string,
  aujourdhui: string = todayISO(),
  session: ChoixDuJour | null = null,
): EcritureMenu {
  return ecrireMenu({ ...(session ?? loadMenu(aujourdhui)), [repas]: slug }, aujourdhui);
}

/** Libère un repas : ses propositions reviennent. */
export function libererPlat(
  repas: CleRepas,
  aujourdhui: string = todayISO(),
  session: ChoixDuJour | null = null,
): EcritureMenu {
  const { [repas]: _libere, ...reste } = session ?? loadMenu(aujourdhui);
  return ecrireMenu(reste, aujourdhui);
}

export interface EcritureFavoris {
  /** faux : la liste ne vaut que pour la session en cours */
  ecrit: boolean;
  favoris: string[];
}

/**
 * Garde une recette, ou l'oublie si elle l'était : un seul geste dans les deux sens.
 *
 * Même contrat que le menu : la liste est relue avant d'être modifiée, `session` prime quand le
 * stockage a refusé la précédente, et un refus rend la liste voulue plutôt que celle d'avant —
 * le cœur que l'on vient de toucher doit se remplir, même s'il ne survivra pas à la session.
 */
export function basculerFavori(slug: string, session: string[] | null = null): EcritureFavoris {
  const avant = session ?? loadFavoris();
  const favoris = avant.includes(slug) ? avant.filter((s) => s !== slug) : [...avant, slug];
  const ecrit = saveFavoris(favoris);
  return { ecrit, favoris: ecrit ? loadFavoris() : favoris };
}

export interface EcritureCourses {
  /** faux : la liste ne vaut que pour la session en cours */
  ecrit: boolean;
  courses: Courses;
}

/** Même contrat que le menu : un refus rend la liste voulue, que l'appelant repasse en `session`. */
function ecrireCourses(courses: Courses): EcritureCourses {
  const ecrit = saveCourses(courses);
  return { ecrit, courses: ecrit ? loadCourses() : courses };
}

/**
 * Met des plats sur la liste de courses.
 *
 * Un plat déjà présent n'est pas dédoublé : ses portions sont remplacées, à sa place. Ajouter
 * deux fois le chili, c'est avoir changé d'avis sur le nombre de convives, pas vouloir en cuisiner
 * deux marmites.
 */
export function ajouterAuxCourses(
  plats: Courses['plats'],
  session: Courses | null = null,
): EcritureCourses {
  const avant = session ?? loadCourses();
  const suivants = avant.plats.map((p) => plats.find((n) => n.slug === p.slug) ?? p);
  for (const plat of plats) {
    if (!suivants.some((p) => p.slug === plat.slug)) suivants.push(plat);
  }
  return ecrireCourses({ ...avant, plats: suivants });
}

/**
 * Retire un plat de la liste.
 *
 * `restants` est la liste telle qu'elle sera sans lui, que seul l'appelant sait calculer — ce
 * module ne connaît pas les recettes. Les coches qui n'y correspondent plus à rien sont oubliées :
 * gardées, elles ressortiraient le jour où le plat revient sur la liste, et l'on rentrerait sans
 * les oignons parce qu'on les avait achetés la semaine d'avant. Sans `restants`, les coches restent.
 */
export function retirerDesCourses(
  slug: string,
  restants?: Article[],
  session: Courses | null = null,
): EcritureCourses {
  const avant = session ?? loadCourses();
  return ecrireCourses({
    plats: avant.plats.filter((p) => p.slug !== slug),
    faits: restants
      ? avant.faits.filter((f) => restants.some((a) => estCoche(a, [f])))
      : avant.faits,
  });
}

/** Coche un article, ou le décoche. Une seule coche par article : la plus récente. */
export function cocherArticle(
  coche: Coche,
  fait: boolean,
  session: Courses | null = null,
): EcritureCourses {
  const avant = session ?? loadCourses();
  const autres = avant.faits.filter((f) => f.cle !== coche.cle);
  return ecrireCourses({ ...avant, faits: fait ? [...autres, coche] : autres });
}

/** Vide la liste : les plats et les coches. */
export function viderCourses(): EcritureCourses {
  return ecrireCourses({ plats: [], faits: [] });
}

/**
 * « Tout effacer » : le profil, les pesées, les copies de secours, le menu du jour, les recettes
 * gardées et la liste de courses.
 *
 * Les clés sont retirées et non vidées par `saveSuivi([])`, qui mettrait de côté un historique
 * illisible — soit une donnée de santé conservée par le bouton qui promet de l'effacer. Le cours,
 * lui, reste : c'est une lecture, pas une donnée personnelle. Le menu, les recettes gardées et la
 * liste de courses partent : ce qu'on choisit de manger dit un régime.
 */
export function effacerDonnees(): boolean {
  return [
    clearProfile(),
    effacerCle(SUIVI_KEY),
    effacerCle(SECOURS_KEY),
    effacerCle(MENU_KEY),
    effacerCle(FAVORIS_KEY),
    effacerCle(COURSES_KEY),
  ].every(Boolean);
}
