import { useWindowDimensions, View } from 'react-native';

/**
 * Le soleil : un disque tomate qui déborde du coin supérieur droit de l'écran.
 *
 * C'est le signe de l'identité, avec la couleur des cartes — le même disque que sur l'icône de
 * l'application et sur les images de partage. Il n'est posé que sur les écrans d'arrivée
 * (« Aujourd'hui », l'accueil) : répété sur chaque page, il cesserait de dire « vous êtes au
 * point de départ ».
 *
 * Décoratif, donc masqué aux lecteurs d'écran et insensible au toucher. Il vit dans le contenu
 * défilant et part avec lui : fixé à l'écran, il passerait sous les cartes à chaque défilement.
 *
 * Ce qui se pose dessus doit rester lisible : seule l'encre principale tient 4,5:1 sur le tomate.
 * Deux précautions, donc. Son diamètre suit la largeur de l'écran — six dixièmes, plafonnés — pour
 * qu'il laisse la même part de la première ligne à 320 points qu'à 430 ; et les écrans qui
 * l'emploient écrivent leur en-tête à l'encre principale.
 */
export default function Soleil({ max = 280 }: { max?: number }) {
  const taille = Math.min(max, useWindowDimensions().width * 0.6);

  return (
    <View
      aria-hidden
      pointerEvents="none"
      className="absolute rounded-full bg-tomate"
      style={{ width: taille, height: taille, top: -taille * 0.52, right: -taille * 0.36 }}
    />
  );
}
