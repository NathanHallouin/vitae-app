/**
 * La liste de courses : les ingrédients de plusieurs recettes, additionnés quand c'est sûr.
 *
 * Trois plats retenus, c'est trois listes d'ingrédients à recopier à la main en repérant que
 * l'oignon revient deux fois. Ce module fait ce travail, avec une règle qui passe avant toutes les
 * autres : **dans le doute, deux lignes restent deux lignes**. Une liste un peu longue se lit ;
 * une liste qui a fondu « 1 citron » dans « 2 cuillères à soupe de jus de citron » envoie acheter
 * la mauvaise chose, et on ne s'en aperçoit qu'en cuisine.
 *
 * Deux lignes ne s'additionnent donc que si elles ont la même **famille** d'unité — des grammes
 * avec des kilos, jamais des grammes avec un sachet — et le même **nom**, à l'accord près. « Oignon »
 * et « oignon rouge » ne sont pas le même nom.
 *
 * Les recettes écrivent leurs ingrédients en français courant, pas dans un format : c'est ce qui
 * les rend agréables à lire, et c'est ici que cela se paie. L'analyseur est tenu par un test qui
 * relit toutes les lignes du catalogue (`packages/content/src/courses.test.ts`).
 *
 * Rien n'est enregistré ici : la liste se recalcule à chaque affichage depuis les plats choisis.
 * Seuls les plats et les coches sont stockés (voir `storage.ts`).
 */

import { nombreSaisi } from './format';
import { accorder, formatQuantite, scaleIngredient } from './quantites';

/**
 * Ce que mesure la quantité d'une ligne.
 *
 * `masse` et `volume` sont ramenées à une unité de base — le gramme, le millilitre — et c'est ce
 * qui permet d'additionner 500 g et 0,3 kg. Les cuillères à soupe et à café restent deux familles :
 * un facteur trois les sépare, et aucune des deux ne se convertit honnêtement en grammes. Un
 * contenant (`unite:gousse`, `unite:boite`) ne s'additionne qu'avec le même. `piece` est ce qui se
 * compte sans unité : deux oignons.
 */
export type Famille = 'masse' | 'volume' | 'cs' | 'cc' | 'piece' | `unite:${string}`;

export interface LigneLue {
  /** en grammes pour une masse, en millilitres pour un volume, sinon telle qu'écrite */
  quantite: number;
  famille: Famille;
  /** le nom mis à plat — minuscules, sans accent, au singulier : ce qui décide d'une addition */
  nom: string;
  /** ce qui a été retiré du nom : une parenthèse, ce qui suit la première virgule */
  precision: string;
  /** l'unité telle que la ligne l'écrit, au singulier (« g », « cl », « gousse ») ; vide sans unité */
  unite: string;
  /** « de », « d’ » ou rien : ce qui relie l'unité au nom dans la ligne d'origine */
  lien: string;
  /** le nom tel que la ligne l'écrit, avec ses accents et son accord */
  libelle: string;
}

/** Les unités de mesure, avec ce qu'elles valent dans l'unité de base de leur famille. */
const MESURES: Record<string, { famille: 'masse' | 'volume'; facteur: number }> = {
  mg: { famille: 'masse', facteur: 0.001 },
  g: { famille: 'masse', facteur: 1 },
  kg: { famille: 'masse', facteur: 1000 },
  ml: { famille: 'volume', facteur: 1 },
  cl: { famille: 'volume', facteur: 10 },
  dl: { famille: 'volume', facteur: 100 },
  l: { famille: 'volume', facteur: 1000 },
  litre: { famille: 'volume', facteur: 1000 },
};

/**
 * Les contenants et les morceaux : des mots qui, suivis de « de », mesurent ce qui vient après.
 *
 * La liste est fermée, et c'est voulu. Reconnaître tout mot suivi de « de » ferait de « 3 poivrons
 * de couleurs différentes » trois unités de « couleurs différentes ». Un mot absent d'ici reste
 * dans le nom : la ligne ne s'additionne alors qu'avec sa jumelle, ce qui est le repli sûr.
 */
const CONTENANTS = new Set([
  'boite',
  'bocal',
  'botte',
  'bouquet',
  'branche',
  'brin',
  'blanc',
  'coeur',
  'cote',
  'cube',
  'dos',
  'feuille',
  'filet',
  'gousse',
  'goutte',
  'jaune',
  'morceau',
  'noisette',
  'noix',
  'paquet',
  'pave',
  'pincee',
  'poignee',
  'pot',
  'rondelle',
  'sachet',
  'steak',
  'tige',
  'trait',
  'tranche',
  'verre',
]);

/**
 * Met un texte à plat pour le comparer : minuscules, sans accent ni ligature, apostrophes ouvertes.
 *
 * `packages/content` a la même fonction pour sa recherche (`aplatir`), et ne peut pas la prêter :
 * il dépend de ce paquet, pas l'inverse.
 */
function aPlat(texte: string): string {
  return texte
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Le singulier d'un mot, pour la comparaison seulement.
 *
 * Volontairement fruste : il retire un « s » final, ou le « x » de « poireaux » et de « choux ».
 * Il fait de « radis » un « radi » — peu importe, ce résultat ne s'affiche jamais, il sert à ce
 * que « oignons » et « oignon » tombent sur la même clé.
 */
function singulier(mot: string): string {
  if (mot.length <= 3) return mot;
  if (/(?:au|eu|ou)x$/.test(mot)) return mot.slice(0, -1);
  return mot.endsWith('s') ? mot.slice(0, -1) : mot;
}

/** Le nom d'un ingrédient, réduit à ce qui décide d'une addition. */
function nomAPlat(libelle: string): string {
  return aPlat(libelle).split(' ').map(singulier).join(' ');
}

/** Sépare le nom de ce qui le précise : une parenthèse, ou ce qui suit la première virgule. */
function separerPrecision(texte: string): { libelle: string; precision: string } {
  const coupe = texte.search(/[(,]/);
  if (coupe === -1) return { libelle: texte.trim(), precision: '' };
  return { libelle: texte.slice(0, coupe).trim(), precision: texte.slice(coupe).trim() };
}

/**
 * Lit une ligne d'ingrédient ; `null` quand elle ne commence pas par un nombre.
 *
 * « Sel, poivre » n'a pas de quantité, et « Le jus d'un citron » l'écrit en toutes lettres : ces
 * lignes ne s'additionnent pas, elles vont telles quelles dans ce qui ne se compte pas.
 */
export function lireLigne(ligne: string): LigneLue | null {
  const m = ligne.trim().match(/^(\d+(?:[.,]\d+)?)\s*(.+)$/);
  if (!m) return null;
  const nombre = nombreSaisi(m[1]);
  if (!Number.isFinite(nombre) || nombre <= 0) return null;
  const reste = m[2];

  // Les cuillères d'abord : « cuillère » seul serait pris pour une pièce.
  const cuillere = reste.match(/^cuill[eè]res?\s+à\s+(soupe|café)\s+(.+)$/i);
  if (cuillere) {
    const { lien, suite } = separerLien(cuillere[2]);
    const { libelle, precision } = separerPrecision(suite);
    if (libelle) {
      return {
        quantite: nombre,
        famille: cuillere[1].toLowerCase() === 'soupe' ? 'cs' : 'cc',
        nom: nomAPlat(libelle),
        precision,
        unite: `cuillère à ${cuillere[1].toLowerCase()}`,
        lien,
        libelle,
      };
    }
  }

  const mots = reste.match(/^(\S+)\s+(.+)$/);
  if (mots) {
    const unite = aPlat(mots[1]);
    const mesure = MESURES[unite] ?? MESURES[singulier(unite)];
    const contenant = CONTENANTS.has(unite) ? unite : singulier(unite);
    const { lien, suite } = separerLien(mots[2]);
    const { libelle, precision } = separerPrecision(suite);

    if (mesure && libelle) {
      return {
        quantite: nombre * mesure.facteur,
        famille: mesure.famille,
        nom: nomAPlat(libelle),
        precision,
        unite: unite === 'litres' || unite === 'litre' ? 'l' : unite,
        lien,
        libelle,
      };
    }

    // Un contenant ne compte que suivi de « de » : « 2 tranches épaisses » garde tout dans le nom.
    if (CONTENANTS.has(contenant) && lien && libelle) {
      return {
        quantite: nombre,
        famille: `unite:${contenant}`,
        nom: nomAPlat(libelle),
        precision,
        unite: singulierAffiche(mots[1]),
        lien,
        libelle,
      };
    }
  }

  const { libelle, precision } = separerPrecision(reste);
  if (!libelle) return null;
  return {
    quantite: nombre,
    famille: 'piece',
    nom: nomAPlat(libelle),
    precision,
    unite: '',
    lien: '',
    libelle,
  };
}

/** « de riz » → le lien et la suite ; sans « de », la suite est le texte entier. */
function separerLien(texte: string): { lien: string; suite: string } {
  const m = texte.match(/^(de\s+|d['’])(.+)$/i);
  return m ? { lien: m[1].replace(/\s+$/, ' '), suite: m[2] } : { lien: '', suite: texte };
}

/** Le singulier d'une unité telle qu'on l'affiche, accents compris : « gousses » → « gousse ». */
function singulierAffiche(mot: string): string {
  const bas = mot.toLowerCase();
  // « dos » et « noix » sont déjà au singulier.
  return CONTENANTS.has(aPlat(bas)) ? bas : bas.replace(/s$/, '');
}

/** Le pluriel d'un mot affiché : « gousses », mais « morceaux » et « nouveaux ». */
function pluriel(mot: string, quantite: number): string {
  if (quantite < 2 || /[sxz]$/i.test(mot)) return mot;
  return /(?:au|eu)$/i.test(mot) ? `${mot}x` : `${mot}s`;
}

/** Ce qui ne prend pas la marque du pluriel au milieu d'un nom : « des bananes bien mûres ». */
const ADVERBES = new Set(['bien', 'très', 'peu', 'non', 'assez', 'extra', 'demi']);

/** Après l'un de ces mots, le nom ne s'accorde plus : « des carottes en rondelles ». */
const PREPOSITIONS = /^(?:de|du|des|d['’].*|à|au|aux|en|pour|sans|avec|dans|sur)$/i;

/**
 * Met au pluriel un nom que toutes les recettes écrivent au singulier.
 *
 * « 1 oignon rouge » dans deux plats fait « 2 oignons rouges », et non « 2 oignons rouge ». Les
 * mots s'accordent un à un jusqu'à la première préposition ; c'est une règle de cuisine, pas de
 * grammaire, et elle se trompera sur une tournure qu'on n'a pas encore écrite — par un « s » de
 * trop ou de moins, jamais par une quantité fausse.
 */
function nomAuPluriel(libelle: string): string {
  const mots = libelle.split(' ');
  const fin = mots.findIndex((m) => PREPOSITIONS.test(m) || /^\d/.test(m));
  const accordes = fin === -1 ? mots.length : fin;
  return mots
    .map((m, i) => (i < accordes && !ADVERBES.has(m.toLowerCase()) ? pluriel(m, 2) : m))
    .join(' ');
}

/** Une recette à cuisiner, et pour combien. */
export interface PlatACuisiner {
  slug: string;
  titre: string;
  /** combien de portions on cuisine */
  portions: number;
  /** pour combien la recette est écrite */
  portionsRecette: number;
  ingredients: string[];
}

export interface Article {
  /** identifie l'article d'un affichage à l'autre : la famille et le nom, pas la quantité */
  cle: string;
  /** ce qui s'affiche ; c'est aussi la signature d'une coche (voir `estCoche`) */
  texte: string;
  /** les titres des recettes qui le demandent */
  recettes: string[];
}

export interface Liste {
  /** ce qui a une quantité, trié par nom */
  comptes: Article[];
  /** les assaisonnements et ce qui s'écrit en toutes lettres, sans doublon */
  divers: Article[];
}

interface Cumul {
  cle: string;
  total: number;
  /** une ligne par apparition, déjà mise à l'échelle */
  sources: { lue: LigneLue; ligne: string; quantite: number }[];
  recettes: string[];
}

/**
 * L'ordre alphabétique, à la française quand le moteur sait le faire.
 *
 * `Intl.Collator` range « œufs » près d'« oignons » et ne sépare pas « Épinards » d'« échalote ».
 * Il se construit au premier tri et non au chargement du module : c'est le seul constructeur
 * `Intl` du métier, et s'il venait à manquer sur un moteur, mieux vaut une liste rangée à l'ordre
 * des caractères qu'un écran qui ne s'ouvre pas — tout ce qui importe ce fichier tomberait avec.
 */
let classement: ((a: string, b: string) => number) | null = null;

function comparer(a: string, b: string): number {
  if (!classement) {
    try {
      const collateur = new Intl.Collator('fr', { sensitivity: 'base' });
      classement = (x, y) => collateur.compare(x, y);
    } catch {
      classement = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
    }
  }
  return classement(a, b);
}

/**
 * Construit la liste de courses de plusieurs plats.
 *
 * Chaque quantité est d'abord mise à l'échelle des portions cuisinées, puis additionnée à celles
 * de même clé. Un article qui ne vient que d'une ligne est rendu **tel que la fiche l'écrit** —
 * avec sa précision, son unité, sa tournure : rien n'est reformulé sans nécessité. Seule une vraie
 * addition est recomposée, et elle perd alors les précisions, qui ne valaient que pour une ligne.
 */
export function listeDeCourses(plats: PlatACuisiner[]): Liste {
  const cumuls = new Map<string, Cumul>();
  const divers = new Map<string, Article>();

  for (const plat of plats) {
    if (!(plat.portions > 0) || !(plat.portionsRecette > 0)) continue;
    const facteur = plat.portions / plat.portionsRecette;

    for (const brute of plat.ingredients) {
      const ligne = brute.trim();
      const lue = lireLigne(ligne);

      if (!lue) {
        // « Sel, poivre, thym » : trois choses, que trois recettes citent dans trois ordres.
        for (const morceau of ligne.split(',')) {
          const texte = majuscule(morceau.trim());
          if (!texte) continue;
          const cle = `divers|${aPlat(texte)}`;
          const article = divers.get(cle) ?? { cle, texte, recettes: [] };
          if (!article.recettes.includes(plat.titre)) article.recettes.push(plat.titre);
          divers.set(cle, article);
        }
        continue;
      }

      const cle = `${lue.famille}|${lue.nom}`;
      const cumul = cumuls.get(cle) ?? { cle, total: 0, sources: [], recettes: [] };
      const quantite = lue.quantite * facteur;
      cumul.total += quantite;
      cumul.sources.push({ lue, ligne: scaleIngredient(ligne, facteur), quantite });
      if (!cumul.recettes.includes(plat.titre)) cumul.recettes.push(plat.titre);
      cumuls.set(cle, cumul);
    }
  }

  const comptes = [...cumuls.values()]
    .sort((a, b) => comparer(a.sources[0].lue.nom, b.sources[0].lue.nom) || comparer(a.cle, b.cle))
    .map((c) => ({ cle: c.cle, texte: ecrire(c), recettes: c.recettes }));

  return {
    comptes,
    divers: [...divers.values()].sort((a, b) => comparer(a.texte, b.texte)),
  };
}

function majuscule(texte: string): string {
  return texte ? texte[0].toUpperCase() + texte.slice(1) : texte;
}

/** Le texte d'un article : la ligne d'origine s'il n'y en a qu'une, une somme recomposée sinon. */
function ecrire({ total, sources }: Cumul): string {
  if (sources.length === 1) return sources[0].ligne;

  const { famille, lien, libelle } = sources[0].lue;

  if (famille === 'masse' || famille === 'volume') {
    return `${ecrireMesure(total, famille, sources)} ${lien}${libelle}`;
  }

  if (famille === 'piece') {
    // Le nom vient d'une ligne déjà accordée comme la somme : « 2 poivrons rouges » plutôt que
    // « 1 poivron rouge » quand il y en a trois.
    const modele = sources.find((s) => s.lue.quantite >= 2 === total >= 2);
    if (modele) return `${formatQuantite(total)} ${modele.lue.libelle}`;
    // Aucune ne l'est. Vers le pluriel, tout le nom s'accorde ; vers le singulier — deux
    // demi-recettes —, seul le premier mot, comme le fait la fiche quand elle change d'échelle.
    if (total >= 2) return `${formatQuantite(total)} ${nomAuPluriel(sources[0].lue.libelle)}`;
    const [premier, ...suite] = sources[0].lue.libelle.split(' ');
    return [formatQuantite(total), accorder(premier, total), ...suite].join(' ');
  }

  const unite =
    famille === 'cs' || famille === 'cc'
      ? sources[0].lue.unite.replace(/^cuillère/, pluriel('cuillère', total))
      : pluriel(sources[0].lue.unite, total);
  return `${formatQuantite(total)} ${unite} ${lien}${libelle}`;
}

/**
 * Une masse ou un volume additionné : au kilo ou au litre à partir de mille, sinon dans l'unité
 * des recettes quand elles s'accordent — on ne transforme pas « 20 cl » en « 200 ml » sans raison.
 */
function ecrireMesure(
  total: number,
  famille: 'masse' | 'volume',
  sources: Cumul['sources'],
): string {
  // Des décimales et non les fractions de `formatQuantite` : « 1 ⅓ kg » ne se lit sur aucune
  // étiquette, alors que « ½ oignon » se lit très bien.
  if (total >= 1000) {
    const grand = String(Math.round(total / 10) / 100).replace('.', ',');
    return `${grand} ${famille === 'masse' ? 'kg' : 'l'}`;
  }
  const unites = new Set(sources.map((s) => s.lue.unite));
  const commune = unites.size === 1 ? sources[0].lue.unite : null;
  if (commune === 'cl') return `${formatQuantite(total / 10)} cl`;
  return `${formatQuantite(total)} ${famille === 'masse' ? 'g' : 'ml'}`;
}

/** Un article coché : sa clé, et le texte qu'il avait à ce moment-là. */
export interface Coche {
  cle: string;
  texte: string;
}

/**
 * L'article est-il coché ?
 *
 * La clé ne suffit pas, il faut aussi le même texte. On a coché « 2 oignons », puis ajouté un plat :
 * il en faut trois. La case se rouvre — ce qui a été pris ne couvre plus ce qu'il faut, et une
 * case restée cochée ferait rentrer avec deux oignons.
 */
export function estCoche(article: Article, faits: Coche[]): boolean {
  return faits.some((f) => f.cle === article.cle && f.texte === article.texte);
}

/**
 * Pour combien cuisiner un plat qu'on met sur la liste depuis le menu.
 *
 * La recette entière, ou la part de celui qui mange si elle est plus grande — arrondie au demi
 * supérieur, parce qu'un reste vaut mieux qu'un manque. Un chili écrit pour quatre dont on mange
 * une portion et demie se cuisine pour quatre : personne n'achète trois huitièmes de boîte de
 * haricots, et le reste fait le déjeuner du lendemain.
 */
export function portionsACuisiner(portionsRecette: number, part: number): number {
  return Math.ceil(Math.max(portionsRecette, part) * 2) / 2;
}

/**
 * Ce qu'on cuisine pour un menu : un plat par ligne, pour tous les repas où il figure.
 *
 * Le même plat peut être retenu à midi et le soir — c'est un choix permis, et celui de qui cuisine
 * une fois pour deux repas. La liste ne garde qu'une ligne par plat : compter chaque repas à part
 * y laissait la part d'un seul, soit moitié moins de dinde que ce que le menu annonçait. Les parts
 * s'additionnent donc d'abord, et c'est leur somme qu'on compare à la recette.
 *
 * `prevuePour` rend le nombre de portions pour lequel la recette est écrite, ou rien si elle
 * n'existe plus : ce module ne connaît pas le catalogue, et un plat disparu ne s'achète pas.
 */
export function aCuisinerPourLeMenu(
  retenus: { slug: string; portions: number }[],
  prevuePour: (slug: string) => number | undefined,
): { slug: string; portions: number }[] {
  const parts = new Map<string, number>();
  for (const plat of retenus) parts.set(plat.slug, (parts.get(plat.slug) ?? 0) + plat.portions);

  return [...parts].flatMap(([slug, part]) => {
    const recette = prevuePour(slug);
    return recette ? [{ slug, portions: portionsACuisiner(recette, part) }] : [];
  });
}

/**
 * Ce qu'il faut encore écrire sur la liste pour qu'elle couvre `voulus` — rien, si elle le fait.
 *
 * Deux endroits ajoutent, et ne demandent pas la même chose. La fiche règle un nombre de
 * portions : la liste doit le dire exactement, et un écart ramène le bouton. Le menu demande que
 * ses plats y soient **au moins** (`auMoins`) : un chili réglé pour six sur sa fiche, parce qu'on
 * reçoit, couvre déjà les quatre du menu, et l'ajout du menu ne doit pas le ramener à quatre sans
 * rien dire. C'est ce qu'il faisait.
 */
export function resteAMettre(
  voulus: { slug: string; portions: number }[],
  surLaListe: { slug: string; portions: number }[],
  auMoins: boolean,
): { slug: string; portions: number }[] {
  return voulus.filter((voulu) => {
    const present = surLaListe.find((p) => p.slug === voulu.slug);
    if (!present) return true;
    return auMoins ? present.portions < voulu.portions : present.portions !== voulu.portions;
  });
}

export const TEXTES_COURSES = {
  titre: 'Liste de courses',
  intro:
    'Les ingrédients des plats que vous allez cuisiner, additionnés quand c’est sûr. Dans le doute, deux lignes restent deux lignes.',
  ajouter: 'Ajouter à la liste de courses',
  ajouterMenu: 'Mettre ces plats sur la liste de courses',
  /** après un ajout : le bouton cède la place à ce constat, et au lien qui suit */
  ajoutee: 'C’est sur votre liste de courses.',
  voir: 'Voir la liste',
  plats: 'Les plats',
  retirer: 'Retirer',
  /** ce que le bouton dit à qui ne voit pas à côté de quel plat il se trouve */
  retirerLePlat: (titre: string) => `Retirer « ${titre} » de la liste`,
  articles: 'À prendre',
  divers: 'Assaisonnements, et ce qui ne se compte pas',
  /** sous le titre des articles : d'où vient chaque ligne ne s'affiche que s'il y a plusieurs plats */
  pour: 'Pour',
  partager: 'Partager la liste',
  copie: 'La liste est copiée : collez-la où vous voulez.',
  partageImpossible: 'Le partage n’a pas abouti.',
  vider: 'Vider la liste',
  confirmerVider: 'Vider la liste ? Les plats et les cases cochées seront oubliés.',
  annuler: 'Annuler',
  vide: 'Votre liste est vide. Ajoutez-y une recette depuis sa fiche, ou les plats de votre menu depuis « Manger ».',
  versRecettes: 'Voir les recettes',
  toutPris: 'Tout est pris.',
  nonEnregistree:
    'Cette liste n’a pas pu être enregistrée sur cet appareil : elle disparaîtra à la fermeture.',
} as const;

/** « 3 plats · 14 articles » : ce que le catalogue dit de la liste avant qu'on l'ouvre. */
export function compteurCourses(plats: number, articles: number): string {
  if (plats === 0) return 'Aucun plat sur la liste';
  const p = `${plats} plat${plats > 1 ? 's' : ''}`;
  const a = articles === 0 ? 'aucun article' : `${articles} article${articles > 1 ? 's' : ''}`;
  return `${p} · ${a}`;
}

/**
 * La liste en texte brut, pour la partager ou la copier : ce qui reste à prendre, une ligne par
 * article. Ce qui est coché n'y est pas — on envoie la liste à quelqu'un qui passe au magasin.
 */
export function texteAPartager(liste: Liste, faits: Coche[]): string {
  const reste = (articles: Article[]) =>
    articles.filter((a) => !estCoche(a, faits)).map((a) => `– ${a.texte}`);
  const comptes = reste(liste.comptes);
  const divers = reste(liste.divers);

  const blocs: string[] = [TEXTES_COURSES.titre];
  if (comptes.length) blocs.push(comptes.join('\n'));
  if (divers.length) blocs.push([TEXTES_COURSES.divers, ...divers].join('\n'));
  if (blocs.length === 1) blocs.push(TEXTES_COURSES.toutPris);
  return blocs.join('\n\n');
}
