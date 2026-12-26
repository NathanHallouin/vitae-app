/**
 * Le plan de navigation : une barre de quatre entrées, et un parcours de quatre pages.
 *
 * Il a eu deux niveaux — quatre sections en bas, et un bandeau de quatre onglets en haut pour les
 * écrans de résultats. Huit libellés à l'écran, dont quatre de même rang : on ne savait pas par où
 * commencer, ni lequel regarder aujourd'hui. Le bandeau a disparu.
 *
 * Ce qui le remplace n'est pas une navigation mais un **écran d'arrivée**, « Aujourd'hui », qui
 * donne la réponse du jour et ouvre les quatre pages de détail. Une page de détail a un retour et
 * une suite, comme une fiche de recette : on y entre, on en sort, on ne s'y perd pas.
 */

import type { IconName } from './icons';

/**
 * Largeur à partir de laquelle la navigation passe dans l'en-tête et le contenu en deux colonnes.
 * Mesurée, pas devinée : en dessous, les quatre libellés ne tiennent pas à côté de la marque.
 */
export const NAV_BREAKPOINT = 700;

/** L'écran d'arrivée : là où l'application s'ouvre, et où mène l'enregistrement du profil. */
export const ROUTE_JOUR = '/aujourdhui';

export interface NavPage {
  href: string;
  label: string;
  icon: IconName;
}

/**
 * Les quatre pages de détail, **dans l'ordre où on les lit**.
 *
 * L'ordre a changé, et c'est le fond de la refonte. Il suivait la chaîne causale — ce que le corps
 * dépense, ce que ça change dans l'assiette, où cela mène, ce que le mouvement prend en charge —
 * qui est l'ordre d'une explication. Celui-ci est l'ordre d'une journée : ce qu'on mange, ce qu'on
 * bouge, où en est le poids, et seulement ensuite d'où sortent ces chiffres, pour qui veut vérifier.
 * Le cours, lui, garde l'ordre de l'explication (`CHAPITRES` dans `cours.ts`).
 *
 * Les adresses n'ont pas bougé : elles sont indexées, et une adresse indexée ne se renomme pas.
 */
export const PAGES_DETAIL: NavPage[] = [
  { href: '/alimentation', label: 'Manger', icon: 'assiette' },
  { href: '/bouger', label: 'Bouger', icon: 'course' },
  { href: '/poids', label: 'Mon poids', icon: 'balance' },
  { href: '/metabolisme', label: 'D’où viennent mes chiffres', icon: 'flamme' },
];

/**
 * La page qui suit dans le parcours, ou `null` après la dernière et hors du parcours.
 *
 * C'est ce que le pied de chaque page de détail annonce. Après la dernière il n'y a pas de suite à
 * inventer : le pied ramène à « Aujourd'hui ».
 */
export function pageSuivante(href: string): NavPage | null {
  const rang = PAGES_DETAIL.findIndex((p) => p.href === href);
  return rang === -1 ? null : (PAGES_DETAIL[rang + 1] ?? null);
}

/**
 * Les écrans qui restent montés et endormis d'une visite à l'autre.
 *
 * Un navigateur d'onglets sans barre les garde en mémoire : ouvrir « Manger » depuis
 * « Aujourd'hui » puis revenir ne remonte rien, et chaque écran retrouve son défilement. Le profil
 * y figure parce qu'on y revient corriger un poids, et qu'un formulaire remonté à chaque visite
 * reperdrait sa position.
 */
export const ECRANS_MONTES: NavPage[] = [
  { href: ROUTE_JOUR, label: 'Aujourd’hui', icon: 'soleil' },
  ...PAGES_DETAIL,
  { href: '/profil', label: 'Mon profil', icon: 'silhouette' },
];

/**
 * Les quatre entrées de la barre, et le seul niveau de navigation permanent.
 *
 * Quatre intentions différentes : mes chiffres du jour, quoi cuisiner, comprendre, mes
 * informations. Les quatre pages de détail appartiennent à la première — on les ouvre depuis
 * « Aujourd'hui », et la barre y reste allumée sur cette entrée, comme elle reste allumée sur
 * « Recettes » quand une fiche est ouverte.
 *
 * `prefixes` sert à savoir quelle entrée est active, détail compris.
 */
export interface Section {
  cle: 'jour' | 'recettes' | 'comprendre' | 'profil';
  label: string;
  racine: string;
  icon: IconName;
  /** chemins qui appartiennent à la section, préfixe compris */
  prefixes: string[];
}

export const SECTIONS: Section[] = [
  {
    cle: 'jour',
    label: 'Aujourd’hui',
    racine: ROUTE_JOUR,
    icon: 'soleil',
    prefixes: [ROUTE_JOUR, ...PAGES_DETAIL.map((p) => p.href)],
  },
  {
    cle: 'recettes',
    label: 'Recettes',
    racine: '/recettes',
    icon: 'assiette',
    prefixes: ['/recettes'],
  },
  {
    cle: 'comprendre',
    label: 'Comprendre',
    racine: '/comprendre',
    icon: 'info',
    prefixes: ['/comprendre'],
  },
  {
    cle: 'profil',
    label: 'Profil',
    racine: '/profil',
    icon: 'silhouette',
    // Les réglages et la confidentialité sont des sous-pages du profil : c'est là qu'on va les
    // chercher, et la barre ne doit pas se vider quand on les ouvre.
    prefixes: ['/profil', '/reglages', '/confidentialite'],
  },
];

/**
 * La section à laquelle appartient un chemin, ou `null` sur l'accueil — qui n'est dans aucune
 * section et n'affiche donc pas la barre.
 *
 * La comparaison se fait sur le préfixe suivi d'une fin de chaîne ou d'une barre oblique :
 * `/recettes` et `/recettes/curry` sont dans la même section, `/recettes-bis` ne le serait pas.
 */
export function sectionDe(chemin: string): Section | null {
  return (
    SECTIONS.find((s) => s.prefixes.some((p) => chemin === p || chemin.startsWith(`${p}/`))) ?? null
  );
}

/**
 * Ce que l'écran « Aujourd'hui » met en avant, selon ce qui s'est passé depuis la dernière fois.
 *
 * Cette règle choisissait l'écran sur lequel l'application s'ouvrait — le poids, le métabolisme ou
 * l'assiette. Elle avait un défaut qu'elle reconnaissait elle-même : une arrivée variable est une
 * arrivée qu'on n'apprend pas. L'application s'ouvre désormais **toujours au même endroit**, et la
 * règle ne décide plus que de ce qui y est souligné :
 *
 * 1. `'peser'` — la dernière pesée date de plus d'une semaine, ou il n'y en a aucune. C'est le seul
 *    cas où il y a un geste à faire : la carte « Mon poids » porte alors l'appel ;
 * 2. `'recalcule'` — le profil a changé depuis la dernière ouverture : le repère du jour le dit,
 *    parce que c'est le seul moment où un chiffre différent de la veille demande une explication ;
 * 3. `null` — le cas ordinaire. L'écran se lit, il ne réclame rien.
 *
 * Un seul appel à la fois, la pesée d'abord : deux éléments soulignés ne soulignent plus rien.
 */
export function appelDuJour({
  peseePerimee,
  profilModifie,
}: {
  /** vrai quand la dernière pesée date de plus d'une semaine, ou qu'il n'y en a aucune */
  peseePerimee: boolean;
  /** vrai quand le profil a été modifié depuis la dernière ouverture de l'application */
  profilModifie: boolean;
}): 'peser' | 'recalcule' | null {
  if (peseePerimee) return 'peser';
  if (profilModifie) return 'recalcule';
  return null;
}
