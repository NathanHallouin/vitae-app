import type { DimensionValue } from 'react-native';

/**
 * Les mêmes marges, laissées au navigateur.
 *
 * Expo Router 58 ne fournit plus de mesure sur le web : il annonce zéro partout. Le CSS, lui, sait
 * la réponse — `env()` est résolu à la mise en page, donc juste dès le premier affichage, là où une
 * mesure en JavaScript n'arrive qu'après l'hydratation et décale l'en-tête sous les yeux.
 *
 * `viewport-fit=cover`, dans `+html.tsx`, est ce qui rend ces valeurs non nulles.
 *
 * Le transtypage tient à React Native, qui n'admet pas `env()` parmi les longueurs ;
 * react-native-web passe la chaîne telle quelle au CSS.
 */
const MARGES = {
  haut: 'env(safe-area-inset-top)' as DimensionValue,
  bas: 'env(safe-area-inset-bottom)' as DimensionValue,
};

export function useMarges(): { haut: DimensionValue; bas: DimensionValue } {
  return MARGES;
}
