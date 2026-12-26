/**
 * La palette, une fois pour toutes.
 *
 * Trois consommateurs ont besoin de ces valeurs : la feuille du site, celle de l'application
 * native, et le code natif lui-même — `react-native-svg` n'a pas de `currentColor`, la barre
 * d'onglets et la barre d'état veulent une couleur en clair. Les écrire trois fois, c'est se
 * garantir qu'un jour le vert du site et celui de l'application ne sont plus le même vert.
 *
 * La feuille est donc engendrée d'ici, par `bun run tokens`. Ce module ne dépend de rien et ne rend
 * rien : il ne contient que des valeurs, et de quoi mesurer leur contraste.
 *
 * ── « Solaire » ───────────────────────────────────────────────────────────────────────────────
 * Un fond crème, un vert forêt pour ce qui porte l'action, un rouge tomate et un jaune pour ce qui
 * doit se voir. Les surfaces se distinguent par leur couleur, jamais par un filet : c'est ce qui
 * donne à l'écran son air de papier découpé, et c'est pourquoi chaque aplat vient avec la couleur
 * du texte qu'il porte (`tomate` / `surTomate`, `soleil` / `surSoleil`…). Une couleur de fond sans
 * sa couleur de texte est une invitation à poser dessus un texte illisible.
 */

export interface Palette {
  bg: string;
  surface: string;
  /** un cran sous la surface : champs de saisie, pastilles, fonds de liste */
  surface2: string;
  text: string;
  muted: string;
  muted2: string;
  faint: string;
  divider: string;
  border: string;
  borderStrong: string;
  /** ce qui s'actionne : le fond d'un bouton plein */
  primary: string;
  /** le même, pressé */
  primaryDark: string;
  /** le texte posé sur `primary` */
  onPrimary: string;
  /** l'état choisi ou actif, en texte et en trait : l'onglet courant, l'option retenue */
  primaryInk: string;
  /** le fond de ce même état */
  primaryTint: string;
  /** un lien dans du texte courant */
  lien: string;
  /** le fond vide d'une jauge : il doit se lire comme « il reste ça », pas comme un filet */
  gaugeTrack: string;
  /**
   * Le bloc qui porte la réponse d'un écran, et le texte qu'il porte.
   *
   * Distinct de `primary` parce qu'il ne s'actionne pas, et parce qu'il change de nature d'un thème
   * à l'autre : une forêt sur le crème, un soleil dans la nuit. `surBlocDoux` est son surtitre.
   */
  bloc: string;
  surBloc: string;
  surBlocDoux: string;
  /** les trois aplats d'appui, chacun avec son texte */
  tomate: string;
  surTomate: string;
  soleil: string;
  surSoleil: string;
  sauge: string;
  surSauge: string;
  /**
   * La mesure constatée face à la valeur prévue : le repère de dépense sur la fourchette, le
   * curseur d'IMC, le rythme réel face au plan. Elle ne décore pas.
   */
  accent: string;
  errorBg: string;
  errorInk: string;
  warnBg: string;
  warnInk: string;
  macroProt: string;
  macroFat: string;
  macroCarb: string;
}

/**
 * Le rapport de contraste entre deux couleurs opaques, selon WCAG 2.1.
 *
 * Il vit ici parce que la règle vit ici : 4,5 pour un texte, 3 pour un trait ou un grand chiffre.
 * `tokens.test.ts` l'applique à chaque couple employé à l'écran, dans les deux thèmes — les
 * rapports ne sont donc plus recopiés dans un commentaire, où ils vieillissaient sans prévenir.
 */
export function contraste(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (clair + 0.05) / (sombre + 0.05);
}

function luminance(hex: string): number {
  const canaux = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * canaux[0] + 0.7152 * canaux[1] + 0.0722 * canaux[2];
}

/** Le jour : crème, forêt, tomate, soleil. */
export const LIGHT: Palette = {
  bg: '#fbf3e4',
  surface: '#fffdf8',
  surface2: '#f3e8d2',
  text: '#1f2a1c',
  muted: '#465040',
  muted2: '#525c4b',
  faint: '#5b6554',
  divider: '#efe4cd',
  border: '#dccfb3',
  borderStrong: '#a39a82',
  primary: '#1f3d2b',
  primaryDark: '#152c1e',
  onPrimary: '#fbf3e4',
  primaryInk: '#1f3d2b',
  primaryTint: 'rgba(255, 209, 102, 0.45)',
  lien: '#a83214',
  gaugeTrack: '#e4d6b8',
  bloc: '#1f3d2b',
  surBloc: '#fbf3e4',
  surBlocDoux: '#ffd166',
  tomate: '#ff5a36',
  surTomate: '#2a0d05',
  soleil: '#ffd166',
  surSoleil: '#33270a',
  sauge: '#cfe3c1',
  surSauge: '#1f3d2b',
  accent: '#a83214',
  errorBg: '#ffdcd2',
  errorInk: '#8a1c06',
  warnBg: '#ffe7ad',
  warnInk: '#5a3c00',
  macroProt: '#a83214',
  macroFat: '#7d5a00',
  macroCarb: '#2c6a3d',
};

/**
 * Le soir : la même palette une fois le soleil couché.
 *
 * Le bloc de réponse s'inverse — il était une forêt sur le crème, il devient le soleil dans la
 * nuit — parce qu'un vert profond sur un fond vert-noir ne se détacherait plus. Les aplats tomate
 * et soleil gardent leur valeur : ce sont eux qui font reconnaître l'application d'un thème à
 * l'autre.
 */
export const DARK: Palette = {
  bg: '#111812',
  surface: '#1a241b',
  surface2: '#243026',
  text: '#f6eedd',
  muted: '#c5cbb8',
  muted2: '#b7beaa',
  faint: '#a8b09b',
  divider: '#243026',
  border: '#35453a',
  borderStrong: '#586a5c',
  primary: '#ffd166',
  primaryDark: '#f0bd45',
  onPrimary: '#241b05',
  primaryInk: '#ffd166',
  primaryTint: 'rgba(255, 209, 102, 0.16)',
  lien: '#ff9478',
  gaugeTrack: '#35453a',
  bloc: '#ffd166',
  surBloc: '#1c1503',
  surBlocDoux: '#4f3a00',
  tomate: '#ff5a36',
  surTomate: '#2a0d05',
  soleil: '#ffd166',
  surSoleil: '#33270a',
  sauge: '#2b4433',
  surSauge: '#e3efd9',
  accent: '#ff9478',
  errorBg: '#3d1c14',
  errorInk: '#ffb9a8',
  warnBg: '#33290f',
  warnInk: '#ffdb8f',
  macroProt: '#ff9478',
  macroFat: '#f0c35a',
  macroCarb: '#8fd6a2',
};

export const PALETTES = { light: LIGHT, dark: DARK } as const;

export type ColorMode = keyof typeof PALETTES;

/** Nom de la variable CSS pour chaque entrée de la palette : `primaryInk` → `--t-primary-ink`. */
export const CSS_VARIABLES = Object.fromEntries(
  Object.keys(LIGHT).map((cle) => [
    cle,
    `--t-${cle.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`,
  ]),
) as Record<keyof Palette, string>;

/**
 * Échelle typographique.
 *
 * Un cran au-dessus de ce qu'elle a été : le texte courant est à 15, plus rien n'est sous 12. La
 * Bricolage Grotesque est étroite, elle supporte ce point de plus sans allonger les lignes.
 *
 * `input` reste à 16. En dessous, Safari iOS zoome à la mise au point d'un champ, et l'écran part
 * en écharpe. Ce n'est pas une préférence esthétique, et un test le tient.
 *
 * `hero` est le chiffre du bloc de réponse : un par écran, et rien d'autre n'a cette taille.
 */
export const FONT_SIZES = {
  micro: 12,
  caption: 13,
  small: 14,
  base: 15,
  option: 16,
  body: 16,
  input: 16,
  stat3: 19,
  h3: 21,
  stat2: 26,
  h2: 28,
  stat: 36,
  h1: 34,
  display: 46,
  hero: 68,
} as const;

/**
 * Rayons. Généreux, et c'est la moitié du caractère de l'interface : une carte est un galet, un
 * bouton est une pastille.
 */
export const RADII = { card: 28, bloc: 32, control: 16 } as const;

/**
 * Les durées du mouvement, en millisecondes.
 *
 * Une échelle plutôt que des valeurs au cas par cas : c'est ce qui fait qu'une application paraît
 * réglée plutôt qu'animée. Trois principes tiennent ces chiffres :
 *
 * — ce qui répond à un doigt doit être imperceptible (`instant`) ; au-delà de 150 ms, le contrôle
 *   semble mou ;
 * — ce qui apparaît ou se replie prend `normal` : assez pour que l'œil suive le mouvement et
 *   comprenne d'où vient l'élément, pas assez pour attendre ;
 * — `compteur` est plus long à dessein. Voir un chiffre monter est la seule animation de cette
 *   application qui porte du sens : elle dit que le nombre vient d'être recalculé pour vous.
 *
 * `cascade` est le décalage entre deux éléments d'une même arrivée. Assez pour lire une direction,
 * trop peu pour se remarquer élément par élément.
 *
 * `compteur` est la durée sur laquelle un chiffre monte ou descend vers sa nouvelle valeur après
 * un recalcul ; le réglage « moins de mouvement » la supprime, et le nombre s'affiche alors
 * directement.
 */
export const MOTION = {
  instant: 120,
  rapide: 200,
  normal: 320,
  lent: 520,
  compteur: 700,
  cascade: 60,
} as const;
