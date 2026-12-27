import { Share } from 'react-native';

/**
 * Envoyer un texte ailleurs, en natif : la feuille de partage du système.
 *
 * La liste de courses part ainsi vers les messages, les notes ou un rappel — là où elle sera lue
 * au magasin, par soi ou par quelqu'un d'autre. `Share` est dans React Native et ne demande aucune
 * permission ; c'est le même choix que pour la sauvegarde (`lib/sauvegarde.ts`).
 *
 * `'copie'` n'arrive jamais ici : c'est le repli du site, quand le navigateur n'a pas de feuille
 * de partage. Le type est commun aux deux fichiers pour que l'écran n'ait qu'un cas à écrire.
 */
export async function partagerTexte(
  texte: string,
  titre: string,
): Promise<'partage' | 'copie' | 'annule'> {
  const resultat = await Share.share({ message: texte, title: titre });
  return resultat.action === Share.dismissedAction ? 'annule' : 'partage';
}
