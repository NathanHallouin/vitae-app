/**
 * Le support de persistance sur le web : `localStorage`.
 *
 * Metro choisit ce fichier plutôt que `store.ts` quand la plateforme est le web, sur la seule foi
 * de son extension. MMKV, qui est un module natif, n'entre donc jamais dans le paquet du site —
 * et le reste du code n'a aucune branche de plateforme à porter.
 *
 * L'interface est volontairement identique, y compris sa synchronicité : c'est elle qui permet à
 * `ProfileProvider` de lire le profil dès l'initialisation de son état, sans écran d'attente.
 *
 * **Une écriture refusée lève, et c'est le contrat.** Quota atteint, navigation privée verrouillée,
 * cookies bloqués : `@vitae/core/storage` rattrape l'exception et la rend sous forme de booléen, que
 * l'écran sait dire. Ce fichier l'avalait, si bien que `saveSuivi` rendait vrai sur le site et que
 * l'avertissement de `SuiviCard` n'y est jamais apparu. `store.web.test.ts` tient la règle.
 *
 * Attention au simple accès à `window.localStorage` : cookies bloqués, c'est lui qui lève.
 */

import { concerneLesDonnees, type ProfileStore } from '@vitae/core/storage';

/** `null` pendant l'export statique, qui exécute ce module dans Node. */
const support = (): Storage | null =>
  typeof window === 'undefined' ? null : (window.localStorage ?? null);

export const nativeProfileStore: ProfileStore = {
  getItem: (key) => support()?.getItem(key) ?? null,
  setItem(key, value) {
    const stockage = support();
    if (!stockage) throw new Error('Stockage local indisponible');
    stockage.setItem(key, value);
  },
  removeItem: (key) => support()?.removeItem(key),
};

/**
 * Prévient quand un **autre** onglet a modifié les données ; rend de quoi cesser d'écouter.
 *
 * L'événement `storage` n'est émis que vers les autres onglets, jamais vers celui qui écrit : il
 * n'y a donc pas de boucle à craindre.
 */
export function surChangementExterne(rappel: () => void): () => void {
  const ecouter = (e: StorageEvent) => {
    if (concerneLesDonnees(e.key)) rappel();
  };
  window.addEventListener('storage', ecouter);
  return () => window.removeEventListener('storage', ecouter);
}

/**
 * Sur le web, le profil n'est **pas** lisible au premier rendu.
 *
 * Les pages sont pré-rendues à la compilation, où `localStorage` n'existe pas : lire dès le premier
 * rendu du navigateur produirait un balisage différent de celui qui a été livré, et l'hydratation
 * échouerait. La lecture est donc reportée d'un rendu, dans un effet.
 *
 * **Cette constante manquait.** `ProfileProvider` l'importe de `@/lib/store`, Metro résolvait ce
 * fichier-ci, et elle valait donc `undefined`. Le comportement était juste — `undefined` est faux,
 * et faux est ce que le web veut — mais par coïncidence, pas par contrat. Le commentaire d'en-tête
 * de `ProfileProvider` affirmait pourtant que « la différence est décidée par le fichier que Metro
 * choisit » : c'était vrai d'un seul côté de la paire.
 *
 * Ce que ça coûtait : inverser la polarité du drapeau — le renommer `LECTURE_DIFFEREE`, par
 * exemple — aurait donné au web la mauvaise branche en silence, sans que TypeScript bronche, celui-ci
 * résolvant toujours `store.ts`. Une règle de CI vérifie désormais que les deux moitiés d'une paire
 * exportent les mêmes noms.
 */
export const LECTURE_IMMEDIATE = false;

const THEME_KEY = 'vitae.v1.theme';

export type StoredTheme = 'light' | 'dark' | 'system';

// Le thème se lit au chargement du module, avant tout rendu : une exception ici ne laisserait pas
// même un écran d'erreur. Et une préférence d'affichage non retenue ne mérite pas d'avertissement.
export function loadTheme(): StoredTheme {
  try {
    const value = nativeProfileStore.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

export function saveTheme(theme: StoredTheme): void {
  try {
    nativeProfileStore.setItem(THEME_KEY, theme);
  } catch {
    // Le choix vaut pour la session.
  }
}
