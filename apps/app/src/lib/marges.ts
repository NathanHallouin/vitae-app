import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Ce que l'encoche et la barre de gestes prennent à l'écran — la version native, mesurée.
 *
 * Seulement le haut et le bas : ce sont les deux bords que l'en-tête et la barre des sections
 * touchent, et personne d'autre n'en a besoin.
 */
export function useMarges(): { haut: number; bas: number } {
  const { top, bottom } = useSafeAreaInsets();
  return { haut: top, bas: bottom };
}
