import type { ReactNode } from 'react';
import { View } from 'react-native';
import Apparition from '@/components/ui/Apparition';
import { useNavEnHaut } from '@/lib/largeur';

/**
 * La réponse à gauche, le détail à droite — sur écran large seulement.
 *
 * Sur un téléphone, le bloc de réponse est en haut et les cartes défilent en dessous : c'est
 * l'ordre de lecture naturel d'une colonne unique. Sur un écran large, la même pile envoie le bloc
 * hors champ dès qu'on descend d'une carte, et la réponse de la page — celle que tout le reste
 * détaille — disparaît au moment précis où on lit son détail.
 *
 * En deux colonnes, **la réponse reste au même endroit de l'œil** pendant qu'on parcourt les
 * cartes. C'est la seule raison de ce découpage : il ne remplit pas une largeur, il garde un
 * repère.
 *
 * Le seuil est celui de la navigation (`useNavEnHaut`), et non un palier propre à ces pages.
 *
 * La cascade d'arrivée ne porte que la colonne de droite : à gauche il n'y a qu'un élément, et
 * décaler un élément seul ne dessine aucun ordre de lecture — cela ne fait que retarder la
 * réponse.
 */
export default function ColonnesResultat({
  reponse,
  children,
}: {
  /** le `Bloc` de la page : un seul, et c'est lui qui passe à gauche */
  reponse: ReactNode;
  /** les cartes de détail */
  children: ReactNode;
}) {
  const large = useNavEnHaut();

  if (!large) {
    return (
      <View className="gap-3">
        <Apparition depuis={1}>
          {reponse}
          {children}
        </Apparition>
      </View>
    );
  }

  return (
    <View className="flex-row items-start gap-6">
      {/* 360 points : la largeur d'un téléphone, celle pour laquelle le bloc est dessiné. */}
      <View className="w-[360px] flex-none">{reponse}</View>
      <View className="min-w-0 flex-1 gap-3">
        <Apparition depuis={1}>{children}</Apparition>
      </View>
    </View>
  );
}
