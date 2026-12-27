/**
 * Export et import des données locales, en JSON.
 *
 * C'est le substitut assumé à la synchronisation : sans compte ni serveur, un vidage du cache du
 * navigateur, une navigation privée ou un changement d'appareil font disparaître des mois de
 * pesées sans recours. Ce module est ce recours, et il doit être livré **en même temps** que le
 * suivi de poids — créer des données précieuses sans porte de sortie serait leur tendre un piège.
 *
 * Deux exigences guident le format, et elles ne sont pas les mêmes :
 *
 * — **Il doit se relire soi-même**, y compris une version plus ancienne. D'où le champ `v`, et une
 *   lecture qui accepte ce qu'elle comprend plutôt que de tout rejeter.
 * — **Il doit pouvoir devenir un format d'import serveur** si des comptes apparaissent un jour
 *   (voir docs/ROADMAP.md). C'est pourquoi il porte des noms de champs explicites plutôt que la forme
 *   interne du stockage, et une date d'export : un serveur qui reçoit deux fichiers doit pouvoir
 *   les départager.
 *
 * Ce que le fichier ne contient pas, volontairement : ni identifiant, ni jeton, ni rien qui
 * désigne un appareil. Il est fait pour être rangé dans un dossier, pas pour être reconnu.
 */

import {
  lirePesees,
  lireSecours,
  loadFavoris,
  loadLu,
  loadProfile,
  loadSuivi,
  parseLu,
  parseProfile,
  type StoredProfile,
} from './storage';
import type { Pesee } from './suivi';

const SAUVEGARDE_VERSION = 1;

export interface Sauvegarde {
  profil: StoredProfile | null;
  pesees: Pesee[];
  /**
   * Les notions du cours déjà lues.
   *
   * Le champ est arrivé après la version 1 du format et n'a pas fait monter `v` : une sauvegarde
   * ancienne se relit sans lui, et une sauvegarde récente lue par une version ancienne l'ignore.
   * C'est exactement ce que la lecture tolérante est censée permettre — faire monter la version
   * pour un champ facultatif condamnerait des fichiers parfaitement lisibles.
   */
  lu: string[];
  /**
   * Les recettes gardées.
   *
   * Arrivées comme `lu`, après la version 1 et sans la faire monter. `null` à la lecture d'un
   * fichier qui ne porte pas le champ : il a été écrit avant qu'elles n'existent et n'a rien à en
   * dire — ce qui n'est pas dire qu'il n'y en a aucune. Une liste vide, elle, est une réponse.
   * `restaurerDonnees` tient les deux à part.
   *
   * Le menu du jour et la liste de courses ne sont pas sauvegardés — ce sont des choses de la
   * semaine, périmées bien avant qu'on ait besoin du fichier.
   */
  favoris: string[] | null;
}

/**
 * Le nom du fichier proposé à l'enregistrement.
 *
 * Daté, parce qu'on exporte plusieurs fois et qu'un dossier de téléchargements finit sinon avec
 * `sauvegarde (3).json`, dont personne ne sait ce qu'il contient.
 */
export function nomDeFichier(aujourdhui: string): string {
  return `metabolisme-de-base-${aujourdhui}.json`;
}

export function construireSauvegarde(
  profil: StoredProfile | null,
  pesees: Pesee[],
  exporteLe: string,
  lu: string[] = [],
  secours: string[] = [],
  favoris: string[] = [],
): string {
  return `${JSON.stringify(
    {
      v: SAUVEGARDE_VERSION,
      application: 'Métabolisme de base',
      exporteLe,
      profil,
      pesees,
      lu,
      favoris,
      // Seulement s'il y en a : le cas ordinaire n'a pas à porter un champ qui inquiète.
      ...(secours.length ? { secours } : {}),
    },
    null,
    2,
  )}\n`;
}

/**
 * La sauvegarde de ce qui est enregistré, sans passer par l'état de l'application.
 *
 * C'est ce dont l'écran d'erreur a besoin : il s'affiche quand les fournisseurs sont tombés, et
 * c'est justement le moment où quelqu'un veut mettre ses pesées à l'abri.
 */
export function sauvegarderLeStockage(exporteLe: string): string {
  return construireSauvegarde(
    loadProfile(),
    loadSuivi(),
    exporteLe,
    loadLu(),
    lireSecours(),
    loadFavoris(),
  );
}

/** Dit quand la restauration n'a pas pu s'écrire — et que rien n'a été touché. */
export const RESTAURATION_ECHOUEE =
  'La restauration n’a pas pu être enregistrée : le stockage est plein ou bloqué. Vos données d’avant sont intactes ; gardez bien votre copie.';

/** Ce qu'une lecture peut renvoyer, pour que l'écran sache quoi dire. */
export type Lecture =
  { ok: true; sauvegarde: Sauvegarde; message: string } | { ok: false; message: string };

/**
 * Relit une sauvegarde.
 *
 * Les messages d'erreur nomment ce qui ne va pas plutôt que de dire « fichier invalide » : quand
 * on restaure des données auxquelles on tient, savoir *pourquoi* ça a échoué décide de la suite —
 * réessayer avec un autre fichier, ou aller le chercher ailleurs.
 */
export function lireSauvegarde(texte: string): Lecture {
  const brut = texte.trim();
  if (!brut) return { ok: false, message: 'Le fichier est vide.' };

  let data: unknown;
  try {
    data = JSON.parse(brut);
  } catch {
    return {
      ok: false,
      message: 'Ce n’est pas un fichier de sauvegarde : le contenu n’est pas du JSON lisible.',
    };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return { ok: false, message: 'Ce fichier ne contient pas une sauvegarde.' };
  }

  const s = data as Record<string, unknown>;
  if (typeof s.v !== 'number') {
    return { ok: false, message: 'Ce fichier ne porte pas de version : il ne vient pas d’ici.' };
  }
  if (s.v > SAUVEGARDE_VERSION) {
    return {
      ok: false,
      message:
        'Ce fichier vient d’une version plus récente de l’application. Mettez-la à jour avant de restaurer.',
    };
  }

  const pesees = Array.isArray(s.pesees) ? lirePesees(s.pesees) : [];
  const profil = lireProfilDeSauvegarde(s.profil);
  const lu = listeDeSlugs(s.lu);
  // Un champ absent, ou qui n'est pas une liste, ne dit rien des recettes gardées.
  const favoris = Array.isArray(s.favoris) ? listeDeSlugs(s.favoris) : null;

  // Ni les notions lues ni les recettes gardées ne suffisent à justifier une restauration : ce
  // sont des conforts, pas des données qu'on redoute de perdre. Un fichier qui ne contiendrait
  // qu'elles reste un fichier vide.
  if (!profil && pesees.length === 0) {
    return { ok: false, message: 'Ce fichier ne contient ni profil ni pesée à restaurer.' };
  }

  return {
    ok: true,
    sauvegarde: { profil, pesees, lu, favoris },
    message: resume(profil !== null, pesees.length, favoris?.length ?? 0),
  };
}

/** Une liste de slugs lue comme celle du stockage ; un champ absent ou abîmé vaut une liste vide. */
function listeDeSlugs(valeur: unknown): string[] {
  return parseLu(typeof valeur === 'undefined' ? null : JSON.stringify(valeur));
}

/**
 * Le profil d'une sauvegarde passe par `parseProfile`, comme celui du stockage.
 *
 * Importer un profil est exactement lire un profil : lui appliquer une autre validation ferait
 * accepter par le fichier ce que le stockage refuserait, ou l'inverse.
 */
function lireProfilDeSauvegarde(valeur: unknown): StoredProfile | null {
  if (typeof valeur !== 'object' || valeur === null) return null;
  // `parseProfile` prend la chaîne telle qu'elle sort du stockage : on la lui reconstitue.
  return parseProfile(JSON.stringify(valeur));
}

/**
 * Ce que le fichier va remettre, avant qu'on le confirme.
 *
 * Les recettes gardées y figurent quand le fichier en porte : elles remplaceront celles de
 * l'appareil, et l'annoncer est le seul moment où l'on peut encore s'en aviser. Les notions lues
 * n'y sont pas — les perdre ne coûte qu'une pastille.
 */
function resume(avecProfil: boolean, nombreDePesees: number, nombreDeFavoris: number): string {
  const morceaux: string[] = [];
  if (avecProfil) morceaux.push('votre profil');
  if (nombreDePesees === 1) morceaux.push('1 pesée');
  else if (nombreDePesees > 1) morceaux.push(`${nombreDePesees} pesées`);
  if (nombreDeFavoris === 1) morceaux.push('1 recette gardée');
  else if (nombreDeFavoris > 1) morceaux.push(`${nombreDeFavoris} recettes gardées`);
  const liste =
    morceaux.length > 1
      ? `${morceaux.slice(0, -1).join(', ')} et ${morceaux[morceaux.length - 1]}`
      : morceaux.join('');
  return `Prêt à restaurer : ${liste}.`;
}
