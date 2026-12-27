/**
 * Les plats proposés en face des repères de la journée.
 *
 * Ce module ne connaît que les recettes de l'application, et il ne les importe pas : elles lui sont
 * passées par l'appelant. Il a longtemps porté son propre catalogue — soixante-seize plats renvoyant
 * vers une recherche sur Marmiton ou Femme Actuelle, du temps où l'application n'avait pas de quoi
 * remplir une journée. Elle l'a depuis, avec des valeurs contrôlées et un écran de cuisine ; les
 * liens extérieurs ne sortaient plus pour aucun profil, et ils sont partis avec l'arbitrage qu'ils
 * imposaient entre « maison » et « extérieur ».
 *
 * Ce que cela change pour qui lit ce fichier : une proposition est toujours une recette, désignée
 * par son `slug`. Et quand les filtres ne laissent rien pour un repas, il n'y a plus de quoi
 * combler — le repas sort vide, et l'écran le dit (`REPAS_SANS_RECETTE`).
 *
 * Le tirage est aléatoire mais reproductible : même profil et même jour, même proposition d'un
 * rendu à l'autre (sinon deux passages sur l'écran afficheraient deux choses différentes). Ce qui
 * bouge dans la journée, ce sont les décalages demandés par l'utilisateur via « changer ».
 */

import type { Metrics } from './calc';
import type { GoalKey } from './constants';

/** Moment de la journée auquel le plat se prête. */
export const SLOTS = ['matin', 'plat'] as const;
export type Slot = (typeof SLOTS)[number];

/**
 * Ingrédient dominant. Sert à ne pas proposer deux fois la même chose dans une journée : sans ça,
 * le classement par densité protéique remonte trois plats de poisson d'affilée.
 */
export const BASES = [
  'oeufs',
  'laitier',
  'volaille',
  'poisson',
  'boeuf',
  'porc',
  'legumineuse',
  // Le soja est tenu à part des autres légumineuses : c'est la seule base végétale qui atteigne la
  // densité protéique d'une viande, et la règle de variété doit pouvoir le distinguer d'un plat de
  // lentilles. Sans cela, un menu végétarien n'a que deux bases pour quatre plats de la journée.
  'soja',
  'cereale',
] as const;

export type Base = (typeof BASES)[number];

/** Ce qu'une recette contient, pour les filtres d'exclusion. */
export type Ingredient = 'viande' | 'poisson' | 'porc' | 'oeufs' | 'laitier';

/** Filtres proposés à l'utilisateur. */
export type Exclusion = 'poisson' | 'porc' | 'oeufs' | 'laitier' | 'vegetarien';

export const EXCLUSIONS: { key: Exclusion; label: string }[] = [
  { key: 'poisson', label: 'Sans poisson' },
  { key: 'porc', label: 'Sans porc' },
  { key: 'oeufs', label: 'Sans œufs' },
  { key: 'laitier', label: 'Sans laitages' },
  { key: 'vegetarien', label: 'Végétarien' },
];

/** Ce que chaque filtre écarte. « Végétarien » couvre aussi le poisson, contrairement à l'usage. */
const ECARTE: Record<Exclusion, Ingredient[]> = {
  poisson: ['poisson'],
  porc: ['porc'],
  oeufs: ['oeufs'],
  laitier: ['laitier'],
  vegetarien: ['viande', 'poisson', 'porc'],
};

/**
 * Un plat proposable : ce que le moteur a besoin de savoir d'une recette, et rien de plus.
 *
 * Le titre, les étapes et les ingrédients restent dans `packages/content` ; ici ne comptent que les
 * valeurs par portion, le moment de la journée et ce qui sert aux filtres.
 */
export interface Recipe {
  /** l'identifiant de la recette, et la fin de son adresse : `/recettes/<slug>` */
  slug: string;
  title: string;
  /** kcal pour une portion */
  kcal: number;
  /** protéines pour une portion, en g */
  prot: number;
  slot: Slot;
  base: Base;
  contient: Ingredient[];
}

/** Les viandes et le poisson découlent de la base : inutile de les répéter à chaque ligne. */
const IMPLICITE: Partial<Record<Base, Ingredient[]>> = {
  volaille: ['viande'],
  boeuf: ['viande'],
  porc: ['viande', 'porc'],
  poisson: ['poisson'],
  oeufs: ['oeufs'],
  laitier: ['laitier'],
};

/** Ce qu'une recette du catalogue doit fournir pour entrer dans les suggestions. */
export interface EntreeMaison {
  slug: string;
  title: string;
  /** kcal et protéines pour une portion */
  kcal: number;
  prot: number;
  slot: Slot;
  base: Base;
  contient?: Ingredient[];
}

/**
 * Transforme une recette de l'application en plat proposable.
 *
 * Le seul travail est de compléter `contient` : une recette dont la base est le porc contient du
 * porc et de la viande sans avoir à le redire dans son frontmatter.
 */
export function platMaison(e: EntreeMaison): Recipe {
  const contient = [...new Set([...(IMPLICITE[e.base] ?? []), ...(e.contient ?? [])])];
  return { ...e, contient };
}

/** Propositions par repas. Deux : de quoi choisir sans transformer l'écran en catalogue. */
const PAR_REPAS = 2;

/** L'identifiant d'un repas : ce qui se passe dans une adresse et s'enregistre, à l'inverse du libellé. */
export type CleRepas = 'matin' | 'midi' | 'soir';

/**
 * Répartition de la journée. Le compte s'arrête volontairement à 90 % : les 10 % restants sont la
 * collation, un fruit ou un yaourt, qu'il serait absurde de faire passer par une recette.
 */
export const REPAS: readonly { cle: CleRepas; nom: string; part: number; slot: Slot }[] = [
  { cle: 'matin', nom: 'Petit-déjeuner', part: 0.25, slot: 'matin' },
  { cle: 'midi', nom: 'Déjeuner', part: 0.35, slot: 'plat' },
  { cle: 'soir', nom: 'Dîner', part: 0.3, slot: 'plat' },
];

const PART_DES_REPAS = REPAS.reduce((sum, r) => sum + r.part, 0);

/** Ce que l'écran dit d'un repas pour lequel les filtres ne laissent aucune recette. */
export const REPAS_SANS_RECETTE = 'Aucune de nos recettes ne passe vos filtres pour ce repas.';

export interface Suggestion extends Recipe, Apport {
  /** le repas pour lequel le plat est proposé, et donc le budget sur lequel ses portions sont réglées */
  repas: CleRepas;
  /** identifiant du créneau (`midi-0`), pour demander un autre tirage à cette place précise */
  slotKey: string;
}

export interface MealSuggestions {
  cle: CleRepas;
  name: string;
  /** budget calorique du repas */
  budget: number;
  /**
   * Le plat que l'utilisateur a mis à son menu pour ce repas, ou `null`.
   *
   * Il porte ses portions comme une proposition, réglées sur le même budget. Son `slotKey` est la
   * clé du repas seule (`midi`) : ce n'est pas un créneau de tirage, « changer » ne s'y applique pas.
   */
  retenu: Suggestion | null;
  /**
   * Deux propositions au plus ; moins, voire aucune, quand les filtres réduisent trop le choix.
   *
   * Aucune quand un plat est retenu : il n'y a plus rien à proposer pour ce repas. Le tirage du
   * repas est fait quand même, sans être rendu — voir `buildRecipeSuggestions`.
   */
  recipes: Suggestion[];
}

export interface RecipeOptions {
  /** filtres cochés par l'utilisateur */
  excluded?: Exclusion[];
  /** nombre de « changer » demandés, par créneau */
  offsets?: Record<string, number>;
  /**
   * Le jour, `yyyy-mm-dd`. Il entre dans la graine du tirage : mêmes propositions du matin au
   * soir, d'autres le lendemain.
   *
   * Passé par l'appelant, comme `now` partout ailleurs dans le métier — ce module ne lit aucune
   * horloge. Absent, le tirage ne dépend que du profil.
   */
  jour?: string;
  /**
   * Les plats mis au menu, par repas : la clé du repas, le slug de la recette.
   *
   * Le type est celui de `ChoixDuJour` (`storage.ts`), redit ici sous sa forme nue : `storage.ts`
   * importe déjà ce module, et l'importer en retour fermerait le cycle.
   */
  retenus?: Partial<Record<CleRepas, string>>;
  /**
   * Les slugs des recettes gardées. Elles sont proposées avant les autres, à garde-fous égaux :
   * ni un filtre, ni le plancher de densité, ni la règle de variété ne cèdent devant elles.
   */
  favoris?: string[];
}

/**
 * Portions nécessaires pour couvrir le budget, arrondies au demi.
 *
 * Plafonnées à deux : au-delà, on ne conseille plus une recette, on conseille de se resservir
 * trois fois. Chez qui vise 4 000 kcal, trois portions d'un plat protéiné feraient plus de 120 g
 * de protéines en un repas — l'inverse de ce que dit le conseil affiché juste en dessous. Ce qui
 * manque est annoncé (`missingKcal`) plutôt que noyé dans une portion démesurée.
 */
export const MAX_PORTIONS = 2;

function portionsFor(kcal: number, budget: number): number {
  const raw = Math.round((budget / kcal) * 2) / 2;
  return Math.min(MAX_PORTIONS, Math.max(0.5, raw));
}

/** Le budget calorique d'un repas : sa part de l'apport visé. */
export function budgetDuRepas(m: Metrics, cle: CleRepas): number {
  const repas = REPAS.find((r) => r.cle === cle) ?? REPAS[0];
  return Math.round(m.target * repas.part);
}

/** Ce qu'un plat apporte à un repas, une fois ses portions réglées sur le budget. */
export interface Apport {
  /** nombre de portions pour atteindre le budget du repas, arrondi au demi */
  portions: number;
  /** kcal et protéines une fois les portions appliquées */
  totalKcal: number;
  totalProt: number;
  /** ce qui manque pour atteindre le repère du repas ; 0 si la recette suffit */
  missingKcal: number;
}

/**
 * Les portions d'un plat pour un budget, et ce qu'elles apportent.
 *
 * Exportée parce que deux écrans posent la même question — « Manger » pour chaque proposition, la
 * fiche d'une recette pour celui qui la lit — et doivent y répondre pareil. Calculée à deux
 * endroits, la part finirait par différer d'une demi-portion entre la carte qu'on touche et la
 * page qui s'ouvre.
 */
export function apportPour(plat: { kcal: number; prot: number }, budget: number): Apport {
  const portions = portionsFor(plat.kcal, budget);
  const totalKcal = Math.round(plat.kcal * portions);
  return {
    portions,
    totalKcal,
    totalProt: Math.round(plat.prot * portions),
    // En dessous de 80 kcal, l'écart tient dans l'imprécision des tables : inutile d'en parler.
    missingKcal: budget - totalKcal >= 80 ? budget - totalKcal : 0,
  };
}

function toSuggestion(
  recipe: Recipe,
  budget: number,
  repas: CleRepas,
  slotKey: string,
): Suggestion {
  return { ...recipe, repas, slotKey, ...apportPour(recipe, budget) };
}

/** Somme de contrôle d'une chaîne, pour dériver une graine par créneau. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Générateur déterministe : à graine égale, même suite. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function melange<T>(list: T[], seed: number): T[] {
  const out = [...list];
  const rand = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Graine du tirage, dérivée du profil et du jour.
 *
 * Stable à l'intérieur d'une journée : deux rendus du même écran doivent tomber sur les mêmes
 * recettes, et ce qui varie d'un clic à l'autre, ce sont les décalages de `offsets`.
 *
 * Le jour y est entré avec le menu. Tant que la carte n'était qu'un tirage, le profil suffisait ;
 * depuis qu'on y compose sa journée et que le menu repart chaque matin, une graine sans date
 * reproposait chaque matin les six mêmes plats. Le pré-rendu n'en souffre pas : « Manger » n'a pas
 * de profil à la compilation, donc aucune proposition dans le fichier livré.
 */
function graine(m: Metrics, goal: GoalKey, jour: string | undefined): number {
  const profil = `${Math.round(m.target)}-${Math.round(m.poids)}-${goal}`;
  return hash(jour ? `${profil}-${jour}` : profil);
}

/**
 * Le compte de résultats de l'index, en toutes lettres.
 *
 * Il vivait dans `FiltresRecettes.tsx`, écrit deux fois — une fois pour la barre étroite, une fois
 * pour la colonne large — et les deux formulations avaient divergé : « 8 sur 62 » d'un côté,
 * « 8 recettes sur 62 » de l'autre. Le même état se lisait différemment selon la largeur de la
 * fenêtre, ce qui n'a aucune raison d'être ; et une copie dupliquée finit toujours par diverger.
 *
 * Le pluriel est calculé, pas supposé. `${total} recettes` en dur donnait « 1 recettes » le jour
 * où le catalogue n'en compte qu'une — improbable ici, mais c'est le genre de faute qu'on écrit
 * une fois et qu'on ne relit jamais. En français, zéro prend le singulier : « 0 recette ».
 */
export function compteurRecettes(resultats: number, total: number): string {
  const accord = (n: number) => `${n} recette${n > 1 ? 's' : ''}`;
  return resultats === total ? accord(total) : `${accord(resultats)} sur ${total}`;
}

/**
 * Une liste d'ingrédients passe-t-elle les filtres cochés ?
 *
 * Exportée parce que deux écrans en ont besoin et doivent répondre pareil : les suggestions de
 * « Ce que je mange », et la recherche de l'index des recettes. Si « Végétarien » écartait le
 * poisson d'un côté et pas de l'autre, la même recette apparaîtrait à un endroit et pas à l'autre.
 */
export function respecteExclusions(contient: readonly string[], excluded: Exclusion[]): boolean {
  return !excluded.some((e) => ECARTE[e].some((i) => contient.includes(i)));
}

/** Une recette passe si aucun filtre coché ne touche l'un de ses ingrédients. */
function autorisee(recipe: Recipe, excluded: Exclusion[]): boolean {
  return respecteExclusions(recipe.contient, excluded);
}

/**
 * Minimum de protéines pour 1 kcal, en déficit : 7 g pour 100 kcal.
 *
 * En dessous, le plat remplit l'assiette sans protéger le muscle, ce qui est précisément ce qu'on
 * cherche à éviter quand on mange moins.
 */
const DENSITE_MIN = 0.07;

/** Nombre de plats sous lequel on ne descend pas, même si la qualité doit en pâtir. */
const VARIETE_MIN = 8;

const densite = (r: Recipe): number => r.prot / r.kcal;

/**
 * Dans quoi tirer au sort.
 *
 * En déficit, un plancher de densité protéique plutôt qu'une fraction du classement : la fraction
 * laissait passer des plats à 6,5 g pour 100 kcal dès que le catalogue s'allongeait. Si le plancher
 * ne laisse pas assez de choix — au petit-déjeuner, ou filtres à l'appui — on complète par les plus
 * denses de ce qui reste, parce qu'un repas sans proposition serait pire qu'un repas moins dense.
 *
 * Hors déficit, tout ce qui passe les filtres. Une coupe gardait ici « la meilleure moitié du
 * classement », les plus caloriques en prise de masse et les plus proches du budget en maintien ;
 * elle triait le catalogue extérieur et ne s'appliquait déjà pas aux recettes de l'application,
 * qu'elle écartait à tort chez qui vise 4 000 kcal alors que les portions s'ajustent et que ce qui
 * manque est annoncé. Elle est partie avec lui : l'objectif agit par les portions, pas par le choix.
 */
function tirage(candidats: Recipe[], goal: GoalKey): Recipe[] {
  if (goal !== 'seche' && goal !== 'recomp') return candidats;

  const denses = candidats.filter((r) => densite(r) >= DENSITE_MIN);
  if (denses.length >= VARIETE_MIN) return denses;
  // Le tri est stable : à densité égale, l'ordre du catalogue départage, et le tirage reste le même
  // d'une machine à l'autre.
  return [...candidats].sort((a, b) => densite(b) - densite(a)).slice(0, VARIETE_MIN);
}

/** Les recettes gardées d'abord, sans toucher à l'ordre tiré de part et d'autre. */
function favorisDAbord(plats: Recipe[], favoris: Set<string>): Recipe[] {
  if (favoris.size === 0) return plats;
  return [
    ...plats.filter((r) => favoris.has(r.slug)),
    ...plats.filter((r) => !favoris.has(r.slug)),
  ];
}

/**
 * Deux plats par repas, jamais deux fois le même ingrédient dominant dans la journée.
 *
 * Le tirage n'est pas le simple sommet d'un classement : on retient tout ce qui convient à
 * l'objectif, puis on tire au hasard dedans. Sans ça, deux personnes au même objectif voient
 * éternellement les mêmes six plats.
 *
 * `plats` est le catalogue, passé par l'appelant : `packages/content` compile les Markdown et
 * dépend déjà de ce module pour son format, l'importer ici fermerait le cycle. Cela garde aussi le
 * moteur testable sans aucun contenu.
 */
export function buildRecipeSuggestions(
  m: Metrics,
  goal: GoalKey,
  plats: Recipe[],
  options: RecipeOptions = {},
): MealSuggestions[] {
  const excluded = options.excluded ?? [];
  const offsets = options.offsets ?? {};
  const favoris = new Set(options.favoris ?? []);
  const base = graine(m, goal, options.jour);

  /**
   * Les plats mis au menu, relevés pour les trois repas d'un coup.
   *
   * Seul ce qui ne peut pas s'afficher est ignoré : une recette inconnue, un moment qui ne va pas
   * avec le repas, un plat qu'un filtre écarte. Le plancher de densité et la règle de variété, eux,
   * gardent ce que l'application propose — pas ce que l'utilisateur a choisi.
   */
  const retenus = new Map<CleRepas, Recipe>();
  for (const repas of REPAS) {
    const plat = plats.find((r) => r.slug === options.retenus?.[repas.cle]);
    if (!plat || plat.slot !== repas.slot || !autorisee(plat, excluded)) continue;
    retenus.set(repas.cle, plat);
  }

  /**
   * Le tirage des trois repas, deux plats chacun, compte tenu des plats `imposes`.
   *
   * Un plat imposé pèse sur les **autres** repas, le dîner sur le déjeuner comme l'inverse : son
   * ingrédient dominant y est tenu pour servi, et lui-même n'y est pas proposé. Traités repas par
   * repas, le saumon retenu le soir n'aurait pas empêché un autre poisson de sortir à midi.
   *
   * Il ne pèse pas sur son propre repas, qui fait le tirage qu'il aurait fait sans lui. Personne
   * ne voit ce tirage-là ; il sert à tenir en place les repas suivants.
   */
  const tirer = (imposes: Map<CleRepas, Recipe>): Recipe[][] => {
    // Les bases sont suivies par moment de la journée, pas globalement : un smoothie au
    // petit-déjeuner n'a aucune raison d'interdire une salade de lentilles le soir.
    const basesTirees: Record<Slot, Set<Base>> = { matin: new Set(), plat: new Set() };
    const slugsTires = new Set<string>();

    return REPAS.map((repas) => {
      const ailleurs = [...imposes].flatMap(([cle, plat]) => (cle === repas.cle ? [] : [plat]));
      const pris = (r: Recipe) => slugsTires.has(r.slug) || ailleurs.some((p) => p.slug === r.slug);
      const servie = (b: Base) =>
        basesTirees[repas.slot].has(b) ||
        ailleurs.some((p) => p.slot === repas.slot && p.base === b);

      const pool = tirage(
        plats.filter((r) => r.slot === repas.slot && autorisee(r, excluded)),
        goal,
      );

      const picked: Recipe[] = [];
      for (let i = 0; i < PAR_REPAS; i++) {
        const libres = melange(pool, base ^ hash(`${repas.cle}-${i}`)).filter((r) => !pris(r));
        if (libres.length === 0) continue;

        // D'abord ce qui respecte la règle de variété, ensuite le reste : c'est un ordre de
        // préférence et non un filtre, pour ne jamais rendre un repas incomplet quand les filtres
        // réduisent fort le catalogue.
        const varie = (r: Recipe) => !servie(r.base) && !picked.some((p) => p.base === r.base);
        // Les recettes gardées passent devant, mais **à l'intérieur** de chaque rang : la variété
        // reste la première préférence, et le vivier a déjà appliqué les filtres et le plancher
        // de densité. Garder une recette dit « j'aime », pas « passez outre ».
        const ordre = [
          ...favorisDAbord(libres.filter(varie), favoris),
          ...favorisDAbord(
            libres.filter((r) => !varie(r)),
            favoris,
          ),
        ];

        // « Changer » avance d'un rang, et fait le tour : au bout de la liste il ramène au début
        // plutôt que de vider le créneau, qui se retrouvait sans proposition après quelques
        // pressions.
        const choisi = ordre[(offsets[`${repas.cle}-${i}`] ?? 0) % ordre.length];
        picked.push(choisi);
        slugsTires.add(choisi.slug);
        basesTirees[repas.slot].add(choisi.base);
      }
      return picked;
    });
  };

  /**
   * Choisir un plat proposé ne rebat rien.
   *
   * Le tirage de la journée a déjà compté chacune de ses propositions : aucune ne sort deux fois,
   * et la variété est réglée entre elles. Tant que tout ce qui est retenu en fait partie — c'est
   * le cas de qui touche « Choisir » — ce tirage reste donc celui qu'on affiche, et les autres
   * repas ne bougent pas d'un plat. La première écriture imposait le plat choisi à tous les
   * tirages : le déjeuner retenu, son tirage caché en sortait un autre, qui prenait au dîner l'une
   * de ses deux propositions — plus d'une fois sur deux, et souvent celle qu'on allait choisir.
   *
   * Un plat venu d'ailleurs — mis au menu depuis sa fiche — n'a été compté par personne. Lui
   * s'impose, et les propositions s'écartent pour ne répéter ni le plat ni son ingrédient.
   */
  const sansChoix = tirer(new Map());
  const toutEstPropose = REPAS.every((repas, i) => {
    const retenu = retenus.get(repas.cle);
    return !retenu || sansChoix[i].some((r) => r.slug === retenu.slug);
  });
  const tires = toutEstPropose ? sansChoix : tirer(retenus);

  return REPAS.map((repas, i) => {
    const budget = budgetDuRepas(m, repas.cle);
    const retenu = retenus.get(repas.cle);
    return {
      cle: repas.cle,
      name: repas.nom,
      budget,
      retenu: retenu ? toSuggestion(retenu, budget, repas.cle, repas.cle) : null,
      recipes: retenu
        ? []
        : tires[i].map((r, rang) => toSuggestion(r, budget, repas.cle, `${repas.cle}-${rang}`)),
    };
  });
}

/** Ce que les trois repas laissent de côté, à combler par une collation. */
export function snackKcal(m: Metrics): number {
  return Math.round(m.target * (1 - PART_DES_REPAS));
}
