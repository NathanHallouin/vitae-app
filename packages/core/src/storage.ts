/**
 * Persistance du profil sur l'appareil. Aucune base de données : la clé est versionnée et
 * `parseProfile` est le seul point d'entrée, pour pouvoir migrer un format existant sans perdre
 * les données des utilisateurs (voir docs/ROADMAP.md).
 *
 * Le support est injecté par l'application hôte (`setProfileStore`) : `localStorage` sur le web,
 * MMKV sur mobile. Ce module ne connaît donc ni l'un ni l'autre, ce qui lui permet d'être importé
 * par Metro comme par Next sans branche de plateforme. Tant que rien n'est injecté — rendu serveur,
 * tests — l'écriture tient en mémoire et la lecture ne rend rien.
 */

import type { GoalKey, Sexe } from './constants';
import type { Coche } from './courses';
import { todayISO } from './date';
import { type CleRepas, EXCLUSIONS, type Exclusion, REPAS } from './recipes';
import { ajouterPesee, type Pesee, POIDS_MAX, POIDS_MIN } from './suivi';

// La clé reste inchangée entre les versions : c'est le champ `v` qui porte le format, sinon un
// profil v1 deviendrait illisible et ne pourrait plus être migré.
export const PROFILE_KEY = 'vitae.v1.profile';
export const PROFILE_VERSION = 3;

export interface StoredProfile {
  v: number;
  sexe: Exclude<Sexe, ''>;
  /** date de naissance `yyyy-mm-dd` ; l'âge est recalculé à l'affichage */
  naissance: string;
  taille: string;
  poids: string;
  /** index dans `DAILY` : mouvement du quotidien, hors sport */
  daily: number;
  /** index dans `SESSIONS` : volume d'entraînement */
  sessions: number;
  goal: GoalKey;
  /** filtres d'ingrédients cochés sur la page « Ce que je mange » */
  excluded: Exclusion[];
  /**
   * Le poids d'où l'on est parti, en kilogrammes, figé à la première pesée.
   *
   * Il ne sert qu'à une chose, et c'est ce qui justifie de le persister plutôt que de le déduire :
   * la jauge de la page « Mon poids » mesure le chemin fait entre ce poids-là et la cible, et
   * elle a besoin d'une origine qui ne bouge pas. La première pesée de l'historique ferait un point
   * de départ mouvant — elle change dès qu'on supprime une entrée, et le chemin parcouru reculerait
   * sans que rien ne se soit passé sur la balance.
   *
   * Facultatif : un profil enregistré avant cette version reste valide, et la jauge retombe alors
   * sur la première pesée. C'est aussi pourquoi il n'est jamais réécrit une fois posé.
   */
  poidsDepart?: number;
  /**
   * Quand ce poids a été saisi, ISO ; c'est lui qui dit s'il est encore d'actualité.
   *
   * `updatedAt` tenait ce rôle, et il bouge à chaque modification : cocher un filtre de recettes
   * faisait passer pour récent un poids de trois mois, et l'invitation à se repeser disparaissait.
   *
   * Facultatif, donc sans changement de version : un profil d'avant ce champ se lit par
   * `datePoids`, qui retombe sur `updatedAt`.
   */
  poidsLe?: string;
  /** dernière modification, ISO ; sert à décider de l'écran d'ouverture */
  updatedAt: string;
}

export type ProfileInput = Omit<StoredProfile, 'v' | 'updatedAt'>;

/** La date du poids enregistré, y compris pour un profil antérieur à `poidsLe`. */
export function datePoids(profil: StoredProfile): string {
  return profil.poidsLe ?? profil.updatedAt;
}

const GOALS: GoalKey[] = ['seche', 'recomp', 'masse', 'maintien'];

/**
 * v1 posait une seule question mêlant quotidien et sport. On répartit l'ancien index sur les deux
 * axes au plus proche ; le facteur obtenu peut différer un peu, c'est le prix de la correction.
 */
const V1_ACTIVITY: Array<{ daily: number; sessions: number }> = [
  { daily: 0, sessions: 0 },
  { daily: 1, sessions: 1 },
  { daily: 1, sessions: 2 },
  { daily: 2, sessions: 3 },
  { daily: 3, sessions: 4 },
];

function isIndex(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;
}

const CLES_EXCLUSION: string[] = EXCLUSIONS.map((e) => e.key);

/** Filtres inconnus ignorés un à un : un profil reste lisible même après un renommage. */
function lireExclusions(value: unknown): Exclusion[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is Exclusion => typeof v === 'string' && CLES_EXCLUSION.includes(v));
}

/** Lecture tolérante : toute donnée douteuse renvoie `null` plutôt que de casser l'app. */
export function parseProfile(raw: string | null): StoredProfile | null {
  if (!raw) return null;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;

  const p = data as Record<string, unknown>;
  if (p.v !== PROFILE_VERSION && p.v !== 1 && p.v !== 2) return null;
  if (p.sexe !== 'femme' && p.sexe !== 'homme') return null;
  if (typeof p.naissance !== 'string' || typeof p.updatedAt !== 'string') return null;
  if (typeof p.taille !== 'string' || typeof p.poids !== 'string') return null;
  if (typeof p.goal !== 'string' || !GOALS.includes(p.goal as GoalKey)) return null;

  let axes: { daily: number; sessions: number };
  if (p.v === 1) {
    if (!isIndex(p.activity, 4)) return null;
    axes = V1_ACTIVITY[p.activity];
  } else {
    if (!isIndex(p.daily, 3) || !isIndex(p.sessions, 4)) return null;
    axes = { daily: p.daily, sessions: p.sessions };
  }
  // v1 et v2 ignoraient les filtres : un profil migré repart sans exclusion.

  // Un poids de départ hors bornes est écarté sans rejeter le profil : c'est un confort
  // d'affichage, pas une donnée dont dépend un calcul de santé.
  const depart =
    typeof p.poidsDepart === 'number' &&
    Number.isFinite(p.poidsDepart) &&
    p.poidsDepart >= POIDS_MIN &&
    p.poidsDepart <= POIDS_MAX
      ? p.poidsDepart
      : undefined;

  // Même règle : une date illisible tombe seule, et `datePoids` retombe sur `updatedAt`.
  const poidsLe =
    typeof p.poidsLe === 'string' && !Number.isNaN(new Date(p.poidsLe).getTime())
      ? p.poidsLe
      : undefined;

  return {
    v: PROFILE_VERSION,
    sexe: p.sexe,
    naissance: p.naissance,
    taille: p.taille,
    poids: p.poids,
    daily: axes.daily,
    sessions: axes.sessions,
    goal: p.goal as GoalKey,
    excluded: lireExclusions(p.excluded),
    ...(depart === undefined ? {} : { poidsDepart: depart }),
    ...(poidsLe === undefined ? {} : { poidsLe }),
    updatedAt: p.updatedAt,
  };
}

/**
 * Le contrat que doivent remplir `localStorage` et MMKV.
 *
 * **Une écriture qui n'aboutit pas doit lever.** C'est ici, et nulle part avant, que l'exception
 * devient un booléen : un adaptateur qui l'avale fait annoncer à l'écran un enregistrement qui n'a
 * pas eu lieu. Celui du site le faisait, et rien ne le voyait — voir `store.web.test.ts`.
 *
 * Volontairement synchrone : l'application lit le profil au montage et affiche des chiffres dans
 * la foulée. Un support asynchrone imposerait un état de chargement à chaque écran, c'est-à-dire
 * exactement le scintillement que la version native cherche à supprimer.
 */
export interface ProfileStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Repli quand rien n'est injecté : rendu serveur, tests, ou support refusé par le système. */
function memoryStore(): ProfileStore {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

let store: ProfileStore = memoryStore();

/**
 * Branche le support de persistance. À appeler une fois au démarrage de l'application, avant le
 * premier rendu qui lit le profil.
 */
export function setProfileStore(next: ProfileStore): void {
  store = next;
}

/** `null` avant injection du support, en navigation privée verrouillée, ou si rien n'est enregistré. */
export function loadProfile(): StoredProfile | null {
  try {
    return parseProfile(store.getItem(PROFILE_KEY));
  } catch {
    return null;
  }
}

/**
 * Écrit le profil et horodate la modification.
 *
 * **Rend si l'écriture a abouti**, et c'est le changement qui compte. L'échec restait auparavant
 * entre ces accolades : en navigation privée verrouillée ou sur un quota plein, l'application
 * continuait de fonctionner en mémoire, ce qui est le bon comportement — mais personne ne pouvait
 * le dire à l'utilisateur, qui croyait avoir enregistré. Continuer sans le dire n'est pas de la
 * robustesse, c'est une perte de données silencieuse.
 *
 * Les appelants restent libres de l'ignorer, et la plupart le font : ce qui compte est que
 * l'information existe là où quelqu'un vient de créer une donnée qu'il ne pourra pas retrouver.
 */
export function saveProfile(profile: ProfileInput, now: Date = new Date()): boolean {
  const payload: StoredProfile = {
    v: PROFILE_VERSION,
    ...profile,
    updatedAt: now.toISOString(),
  };
  return ecrireCle(PROFILE_KEY, JSON.stringify(payload));
}

export function clearProfile(): boolean {
  return effacerCle(PROFILE_KEY);
}

/**
 * Lecture et écriture brutes, pour les autres données locales que le profil.
 *
 * Le profil garde ses fonctions dédiées, parce qu'il a un format versionné et une lecture
 * tolérante. Les réglages plus simples — les rappels, le thème — n'ont pas besoin de tout cela,
 * mais ils doivent passer par le même support injecté : sans ces deux fonctions, chaque nouveau
 * réglage rouvrirait MMKV ou `localStorage` de son côté, et la règle « un seul point de passage »
 * ne tiendrait pas une version.
 */
export function lireCle(key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

/** Rend si l'écriture a abouti ; sinon le réglage ne vaut que pour la session en cours. */
export function ecrireCle(key: string, value: string): boolean {
  try {
    store.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function effacerCle(key: string): boolean {
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * L'historique des pesées, sous sa propre clé versionnée.
 *
 * Séparé du profil, et c'est délibéré : ce sont deux durées de vie différentes. Le profil se
 * remplace à chaque modification, l'historique s'accumule et représente parfois des années. Les
 * mêler ferait qu'une lecture ratée du profil emporterait les pesées avec elle.
 *
 * `PROFILE_KEY` a montré la voie : la clé ne bouge pas, c'est le champ `v` qui porte le format.
 */
export const SUIVI_KEY = 'vitae.v1.suivi';
const SUIVI_VERSION = 1;

/**
 * Lecture tolérante, **pesée par pesée**.
 *
 * Le profil entier est rejeté au moindre doute parce qu'il se ressaisit en une minute. Un
 * historique, non : rejeter deux ans de pesées parce que l'une d'elles est corrompue serait la
 * pire réponse possible. Chaque entrée est donc jugée seule, et les mauvaises sont écartées.
 */
function parseSuivi(raw: string | null): Pesee[] {
  return lirePesees(entreesDuSuivi(raw) ?? []);
}

/** Les entrées brutes de l'historique ; `null` s'il n'y en a pas, ou s'il est illisible en bloc. */
function entreesDuSuivi(raw: string | null): unknown[] | null {
  if (!raw) return null;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;

  const enveloppe = data as Record<string, unknown>;
  if (enveloppe.v !== SUIVI_VERSION) return null;
  return Array.isArray(enveloppe.pesees) ? enveloppe.pesees : null;
}

/** Les entrées valides d'une liste quelconque, triées et dédoublonnées par jour. */
export function lirePesees(valeurs: unknown[]): Pesee[] {
  let retenues: Pesee[] = [];
  for (const entree of valeurs) {
    if (typeof entree !== 'object' || entree === null) continue;
    const p = entree as Record<string, unknown>;
    if (typeof p.date !== 'string' || typeof p.poids !== 'number') continue;
    // `ajouterPesee` porte déjà les bornes, le tri et le dédoublonnage : on ne les réécrit pas ici.
    retenues = ajouterPesee(retenues, { date: p.date, poids: p.poids });
  }
  return retenues;
}

export function loadSuivi(): Pesee[] {
  try {
    return parseSuivi(store.getItem(SUIVI_KEY));
  } catch {
    return [];
  }
}

/**
 * Les historiques que l'application n'a pas su relire, gardés tels quels.
 *
 * Un historique illisible en bloc — tronqué, ou écrit par une version plus récente — se lit comme
 * une liste vide. L'écran s'en accommode ; la pesée suivante, elle, écrivait cette liste vide plus
 * une entrée par-dessus des années de mesures. La valeur brute est donc copiée ici d'abord.
 *
 * Elle ne se relit pas toute seule : elle part avec la sauvegarde JSON, d'où une version capable de
 * la comprendre — ou une main — pourra la reprendre.
 */
export const SECOURS_KEY = 'vitae.v1.suivi.secours';

/** L'historique brut s'il existe et ne se lit pas, sinon `null`. */
function suiviIllisible(): string | null {
  const brut = lireCle(SUIVI_KEY);
  return brut && entreesDuSuivi(brut) === null ? brut : null;
}

/** Les copies de secours, l'historique en place compris s'il est lui-même illisible. */
export function lireSecours(): string[] {
  // Même forme et même tolérance que les notions lues : une liste de chaînes, sans doublon.
  const gardes = parseLu(lireCle(SECOURS_KEY));
  const enPlace = suiviIllisible();
  return enPlace === null ? gardes : [...new Set([...gardes, enPlace])];
}

/**
 * Écrit l'historique des pesées, et rend si l'écriture a abouti.
 *
 * C'est ici que le silence coûtait le plus cher : une pesée est une donnée que l'utilisateur vient
 * de produire et qu'il ne peut pas reconstituer. L'écran de suivi lit ce retour et le dit — voir
 * `SuiviCard`.
 *
 * Un historique illisible est mis de côté avant d'être remplacé ; si la copie ne passe pas, rien
 * n'est écrit. Refuser une pesée se voit et se rattrape, en perdre deux ans, non.
 */
export function saveSuivi(pesees: Pesee[]): boolean {
  if (suiviIllisible() !== null && !ecrireCle(SECOURS_KEY, JSON.stringify(lireSecours()))) {
    return false;
  }
  return ecrireCle(SUIVI_KEY, JSON.stringify({ v: SUIVI_VERSION, pesees }));
}

/**
 * L'horodatage de la dernière ouverture de l'application.
 *
 * Une seule chose en dépend : savoir si le profil a changé depuis la dernière fois, ce que
 * l'écran « Aujourd'hui » signale alors sur son repère (voir `appelDuJour` dans `nav.ts`). Le
 * comparer à `updatedAt` du profil suffit, et c'est pourquoi c'est un horodatage et non un drapeau :
 * un drapeau demanderait d'être remis à zéro par celui qui l'a levé, donc de coordonner deux
 * écritures ; deux dates se comparent sans rien coordonner.
 *
 * Sa propre clé plutôt qu'un champ du profil : elle s'écrit à chaque lancement, alors que le profil
 * ne s'écrit qu'à une modification. Les mêler ferait passer chaque ouverture pour une modification,
 * ce qui est exactement l'inverse de ce qu'on cherche à mesurer.
 *
 * Absente, elle vaut « jamais ouverte » : la première ouverture après l'installation compte donc
 * comme une modification, et c'est juste — le profil vient d'être rempli.
 */
const OUVERTURE_KEY = 'vitae.v1.ouverture';

/** `null` si l'application n'a encore jamais été ouverte sur cet appareil. */
export function lireDerniereOuverture(): string | null {
  const brut = lireCle(OUVERTURE_KEY);
  if (!brut) return null;
  // Une valeur illisible vaut absence : elle ferait sinon arriver l'application n'importe où.
  return Number.isNaN(new Date(brut).getTime()) ? null : brut;
}

export function marquerOuverture(now: Date = new Date()): void {
  ecrireCle(OUVERTURE_KEY, now.toISOString());
}

/**
 * Les notions du cours déjà lues.
 *
 * Une liste de slugs, et rien d'autre : ni date, ni durée, ni compteur d'ouvertures. Ce qui est
 * lu ne sert qu'à une chose — proposer la notion suivante plutôt que de reproposer les seize — et
 * tout ce qu'on enregistrerait de plus serait de la mesure d'audience, ce que cette application ne
 * fait pas.
 *
 * Sa propre clé, comme les pesées : elle s'accumule alors que le profil se remplace. Son absence
 * ne casse rien, le cours reprend simplement à la première notion.
 *
 * Les identifiants inconnus sont conservés à la lecture plutôt qu'écartés : une notion retirée
 * puis remise garderait ainsi sa marque, et c'est `nombreDeLues` — dans `cours.ts` — qui ignore
 * ce qu'il ne connaît pas au moment de compter.
 */
export const LU_KEY = 'vitae.v1.lu';

export function parseLu(raw: string | null): string[] {
  if (!raw) return [];

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return [...new Set(data.filter((v): v is string => typeof v === 'string'))];
}

export function loadLu(): string[] {
  return parseLu(lireCle(LU_KEY));
}

/** Ajoute une notion aux notions lues. Idempotent : relire ne change rien. */
export function marquerLue(slug: string): string[] {
  const lues = loadLu();
  if (lues.includes(slug)) return lues;
  const prochaines = [...lues, slug];
  ecrireCle(LU_KEY, JSON.stringify(prochaines));
  return prochaines;
}

/**
 * Retire une notion des notions lues.
 *
 * L'état est porté par un bouton, donc il doit se défaire du même bouton : un contrôle qui ne va
 * que dans un sens n'est pas un contrôle, c'est un piège. Le cas réel est banal — on marque lu par
 * réflexe, on s'aperçoit qu'on n'a pas lu.
 */
export function oublierLue(slug: string): string[] {
  const prochaines = loadLu().filter((s) => s !== slug);
  ecrireCle(LU_KEY, JSON.stringify(prochaines));
  return prochaines;
}

export function saveLu(slugs: string[]): boolean {
  return ecrireCle(LU_KEY, JSON.stringify([...new Set(slugs)]));
}

/**
 * Les recettes gardées, dans l'ordre où elles l'ont été.
 *
 * Une liste de slugs et rien d'autre, lue avec la tolérance des notions lues : ce qui n'est pas une
 * chaîne tombe, un doublon aussi. Un slug qui ne correspond plus à aucune recette reste dans la
 * liste sans gêner personne — c'est à l'affichage de ne montrer que ce qui existe, et la recette
 * peut revenir.
 */
export const FAVORIS_KEY = 'vitae.v1.favoris';

export function loadFavoris(): string[] {
  return parseLu(lireCle(FAVORIS_KEY));
}

export function saveFavoris(slugs: string[]): boolean {
  return ecrireCle(FAVORIS_KEY, JSON.stringify([...new Set(slugs)]));
}

/**
 * Le menu du jour : un plat choisi par repas, au plus.
 *
 * Il porte sa date, et c'est ce qui le distingue de tout le reste de ce fichier : relu un autre
 * jour, il ne vaut plus rien. Le menu est un projet de journée, pas un relevé de ce qui a été
 * mangé — garder celui d'hier serait le premier pas vers un journal alimentaire, que cette
 * application refuse d'être. Rien n'est donc conservé des jours passés : le menu suivant écrase.
 *
 * Seuls les slugs sont enregistrés. Les portions, les calories et le budget se recalculent à
 * l'affichage depuis le profil du moment : un poids corrigé entre-temps change la part, pas le plat.
 */
export const MENU_KEY = 'vitae.v1.menu';
const MENU_VERSION = 1;

/** Le plat retenu pour chaque repas : la clé du repas, le slug de la recette. */
export type ChoixDuJour = Partial<Record<CleRepas, string>>;

/**
 * Lecture tolérante, repas par repas — et vide pour tout autre jour que celui demandé.
 *
 * Une clé de repas inconnue ou un slug qui n'est pas une chaîne tombent seuls. Que le slug désigne
 * encore une recette ne se juge pas ici : le stockage ne connaît pas le catalogue (voir
 * `choixValides` dans `menu.ts`).
 */
export function parseMenu(raw: string | null, aujourdhui: string): ChoixDuJour {
  if (!raw) return {};

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof data !== 'object' || data === null) return {};

  const enveloppe = data as Record<string, unknown>;
  if (enveloppe.v !== MENU_VERSION || enveloppe.jour !== aujourdhui) return {};
  if (typeof enveloppe.repas !== 'object' || enveloppe.repas === null) return {};

  const repas = enveloppe.repas as Record<string, unknown>;
  const choix: ChoixDuJour = {};
  for (const { cle } of REPAS) {
    const slug = repas[cle];
    if (typeof slug === 'string' && slug) choix[cle] = slug;
  }
  return choix;
}

export function loadMenu(aujourdhui: string = todayISO()): ChoixDuJour {
  return parseMenu(lireCle(MENU_KEY), aujourdhui);
}

/** Écrit le menu du jour, et rend si l'écriture a abouti. */
export function saveMenu(choix: ChoixDuJour, aujourdhui: string = todayISO()): boolean {
  return ecrireCle(MENU_KEY, JSON.stringify({ v: MENU_VERSION, jour: aujourdhui, repas: choix }));
}

/**
 * La liste de courses : les plats qu'on va cuisiner, et ce qui est déjà dans le panier.
 *
 * Les articles eux-mêmes ne sont pas enregistrés. Ils se recalculent à chaque affichage depuis les
 * recettes (`courses.ts`) : une recette corrigée entre-temps corrige la liste, et il n'y a pas deux
 * versions d'une même quantité à garder d'accord. Une coche porte le texte de l'article au moment
 * où il a été coché, ce qui la fait tomber seule quand la quantité change.
 *
 * Pas de date, contrairement au menu : on fait ses courses pour plusieurs jours, et c'est à
 * l'utilisateur de vider sa liste.
 */
export const COURSES_KEY = 'vitae.v1.courses';

const COURSES_VERSION = 1;

/** Au-delà, ce n'est plus une tablée : c'est le plafond du sélecteur de portions de la fiche. */
const PORTIONS_MAX = 24;

export interface Courses {
  plats: { slug: string; portions: number }[];
  faits: Coche[];
}

/**
 * Lit la liste entrée par entrée : ce qui est lisible est gardé, le reste tombe seul.
 *
 * Un plat sans slug, ou dont les portions ne sont pas un nombre entre 0 exclu et 24, n'a pas de
 * sens à cuisiner ; un slug répété ne compte qu'une fois, une coche répétée aussi.
 */
export function parseCourses(raw: string | null): Courses {
  const vide: Courses = { plats: [], faits: [] };
  if (!raw) return vide;

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return vide;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return vide;

  const enveloppe = data as Record<string, unknown>;
  if (enveloppe.v !== COURSES_VERSION) return vide;

  const plats: Courses['plats'] = [];
  for (const entree of Array.isArray(enveloppe.plats) ? enveloppe.plats : []) {
    if (typeof entree !== 'object' || entree === null) continue;
    const { slug, portions } = entree as Record<string, unknown>;
    if (typeof slug !== 'string' || !slug || plats.some((p) => p.slug === slug)) continue;
    if (typeof portions !== 'number' || !(portions > 0) || portions > PORTIONS_MAX) continue;
    plats.push({ slug, portions });
  }

  const faits: Coche[] = [];
  for (const entree of Array.isArray(enveloppe.faits) ? enveloppe.faits : []) {
    if (typeof entree !== 'object' || entree === null) continue;
    const { cle, texte } = entree as Record<string, unknown>;
    if (typeof cle !== 'string' || typeof texte !== 'string') continue;
    if (faits.some((f) => f.cle === cle)) continue;
    faits.push({ cle, texte });
  }

  return { plats, faits };
}

export function loadCourses(): Courses {
  return parseCourses(lireCle(COURSES_KEY));
}

export function saveCourses(courses: Courses): boolean {
  return ecrireCle(COURSES_KEY, JSON.stringify({ v: COURSES_VERSION, ...courses }));
}

/** Les clés dont un changement, venu d'un autre onglet, doit se voir dans celui-ci. */
const CLES_AFFICHEES: string[] = [
  PROFILE_KEY,
  SUIVI_KEY,
  LU_KEY,
  MENU_KEY,
  FAVORIS_KEY,
  COURSES_KEY,
];

/** Vrai si un changement sur cette clé touche ce qu'affiche l'application ; `null` = tout vidé. */
export function concerneLesDonnees(key: string | null): boolean {
  return key === null || CLES_AFFICHEES.includes(key);
}
