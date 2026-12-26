import Animated from 'react-native-reanimated';
import { withUniwind } from 'uniwind';

/**
 * `Animated.View`, mais qui comprend `className`.
 *
 * Uniwind ne traduit les classes que pour les composants de React Native. `View` en fait partie ;
 * `Animated.View`, qui est une enveloppe de Reanimated, non — les classes y sont silencieusement
 * ignorées. Le symptôme est déroutant : une carte animée perd d'un coup sa bordure et son fond,
 * sans la moindre erreur, et l'on cherche du côté de l'animation alors que le problème est le
 * style.
 *
 * `withUniwind` l'enveloppe une fois pour toutes. Hors du composant, et non à chaque rendu : ce
 * serait un nouveau type à chaque fois, donc un démontage et une animation d'entrée rejouée.
 */
export const VueAnimee = withUniwind(Animated.View);
