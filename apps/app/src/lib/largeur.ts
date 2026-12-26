import { NAV_BREAKPOINT } from '@vitae/core/nav';
import { useWindowDimensions } from 'react-native';

/**
 * Vrai quand la navigation est en haut, dans l'en-tête ; faux quand elle est en bas, sous le
 * pouce. Jamais les deux : l'en-tête et la barre du bas lisent ce même crochet, ce qui garantit
 * qu'il y en a toujours exactement une à l'écran.
 *
 * C'est aussi le seuil des deux colonnes d'une page de détail. Un seul seuil pour toute
 * l'application : un second serait un second endroit où l'interface change d'avis, et rien ne
 * dirait qu'ils restent d'accord.
 */
export function useNavEnHaut(): boolean {
  return useWindowDimensions().width >= NAV_BREAKPOINT;
}
