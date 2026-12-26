/**
 * « Aujourd'hui » : ce que l'écran d'arrivée dit, avant qu'on ouvre quoi que ce soit.
 *
 * L'application avait quatre écrans de résultats de même rang, et rien ne disait par lequel
 * commencer. Celui-ci les précède : une réponse — combien manger aujourd'hui —, puis une carte par
 * détail, chacune avec le chiffre qui donne envie ou non de l'ouvrir. Les quatre écrans existent
 * toujours, avec tout leur contenu ; ils sont devenus des pages qu'on ouvre depuis ici.
 *
 * Ce module ne calcule rien de nouveau. Il choisit, parmi ce que `calc.ts` et `suivi.ts` produisent
 * déjà, le chiffre que chaque carte montre, et il écrit la phrase qui l'accompagne — dans le
 * métier, comme toutes les copies, pour qu'elles se corrigent et se testent sans écran.
 */

import { buildMacros, type Metrics, warningText } from './calc';
import { SESSIONS } from './constants';
import { todayISO } from './date';
import { dec, kcal } from './format';
import { depuisEnClair, type Pesee } from './suivi';

/** Les textes fixes de l'écran. */
export const JOUR = {
  titre: 'Aujourd’hui',
  surtitreRepere: 'Votre repère du jour',
  unite: 'kcal',
  /** affiché sur le repère quand le profil a changé depuis la dernière ouverture */
  recalcule: 'Vos chiffres ont changé',
  cartes: {
    manger: { titre: 'Manger' },
    bouger: { titre: 'Bouger' },
    poids: { titre: 'Mon poids' },
  },
  /** l'appel de la carte « Mon poids » quand la dernière pesée date */
  appelPesee: 'Me peser',
  origine: {
    titre: 'D’où viennent ces chiffres',
    texte: 'Votre dépense, poste par poste, et votre corpulence.',
  },
  vide: {
    titre: 'Vos chiffres du jour, en une minute',
    texte:
      'Quatre questions, et cet écran vous dira combien manger aujourd’hui, combien bouger, et où en est votre poids. Rien n’est envoyé nulle part.',
  },
} as const;

/** « Bonjour » jusqu'à midi, « Bon après-midi » jusqu'à 18 h, « Bonsoir » ensuite — nuit comprise. */
export function salutation(heure: number): string {
  if (heure >= 5 && heure < 12) return 'Bonjour';
  if (heure >= 12 && heure < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

/**
 * « Samedi 26 décembre » : le jour en toutes lettres, sans l'année que personne n'ignore.
 *
 * La capitale est posée ici et non par une classe : la ligne ouvre l'écran, et React Native n'a pas
 * d'équivalent fiable à `::first-letter`.
 */
export function dateDuJour(now: Date = new Date()): string {
  const date = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return date.charAt(0).toUpperCase() + date.slice(1);
}

/** Le chiffre d'une carte et la ligne qui dit ce qu'il mesure. */
export interface CarteDuJour {
  valeur: string;
  legende: string;
}

export interface ResumeDuJour {
  repere: {
    /** l'apport conseillé, en kcal */
    valeur: number;
    /** la fourchette, en une phrase */
    fourchette: string;
    /** une ligne quand le minimum a été relevé, `null` sinon */
    releve: string | null;
  };
  manger: CarteDuJour;
  bouger: CarteDuJour;
  poids: CarteDuJour;
}

/**
 * Ce que montrent le repère et les trois cartes.
 *
 * Trois choix, et chacun écarte une tentation :
 *
 * — **le repère est l'apport conseillé, pas un compteur.** L'écran ne demande rien à saisir et ne
 *   soustrait rien : il rappelle un ordre de grandeur, avec sa fourchette juste en dessous pour que
 *   le nombre ne se lise pas comme une cible à atteindre à l'unité près ;
 * — **« Bouger » dit un nombre de séances par semaine, jamais « la séance du jour ».** Les jours du
 *   programme sont des exemples de placement (`PLACEMENTS` dans `training.ts`), pas un agenda :
 *   annoncer « aujourd'hui : haut du corps » affirmerait une chose que l'application ne sait pas ;
 * — **une fourchette relevée se dit ici aussi, en une ligne.** L'avertissement complet est dans
 *   « Manger » ; le taire sur l'écran d'arrivée ferait passer un minimum de sécurité pour un choix.
 */
export function resumeDuJour({
  metrics,
  sessions,
  dernier,
  cible,
  aujourdhui = todayISO(),
}: {
  metrics: Metrics;
  /** index dans `SESSIONS` */
  sessions: number;
  dernier: Pesee | null;
  /** le poids visé, en kg */
  cible: number;
  aujourdhui?: string;
}): ResumeDuJour {
  // Les couleurs ne servent qu'à l'affichage de la répartition ; seuls les grammes comptent ici.
  const [proteines] = buildMacros(metrics, { prot: '', fat: '', carb: '' });
  const seances = SESSIONS[sessions] ?? SESSIONS[0];
  const viser = `vous visez ${dec(cible)} kg`;

  return {
    repere: {
      valeur: metrics.target,
      fourchette: `Entre ${kcal(metrics.min)} et ${kcal(metrics.max)} kcal, ça marche.`,
      releve: warningText(metrics)
        ? 'Votre minimum a été relevé par sécurité : le détail est dans « Manger ».'
        : null,
    },
    manger: {
      valeur: `${proteines.grams} g`,
      legende: 'de protéines aujourd’hui, le repère qui compte le plus',
    },
    bouger: {
      valeur: seances.perWeek === 0 ? 'Aucune séance' : seances.label,
      legende:
        seances.perWeek === 0
          ? 'par semaine : le mouvement du quotidien fait tout le travail'
          : 'par semaine, en plus du mouvement du quotidien',
    },
    poids: dernier
      ? {
          valeur: `${dec(dernier.poids)} kg`,
          legende: `pesé ${depuisEnClair(dernier.date, aujourdhui)} · ${viser}`,
        }
      : { valeur: `${dec(metrics.poids)} kg`, legende: `jamais pesé ici · ${viser}` },
  };
}
