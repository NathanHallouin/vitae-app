import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { cx } from './primitives';
import Titre from './Titre';

/**
 * Surtitre : 12 px en capitales, pour annoncer un groupe à l'intérieur d'une carte.
 *
 * Il coiffait aussi les cartes elles-mêmes ; c'est désormais `TitreCarte` qui le fait, parce qu'un
 * titre de carte doit se lire en parcourant l'écran, ce qu'une ligne grise en capitales ne permet
 * pas. Ce qui reste ici est l'emploi qui lui va : une étiquette au-dessus d'une liste ou d'un
 * groupe de champs.
 *
 * L'interlettrage de 1,4 px est celui en dessous duquel les capitales de la Bricolage Grotesque,
 * étroites, se collent à cette taille.
 *
 * `niveau` en fait un vrai titre de document quand le groupe mérite d'entrer au sommaire.
 */
export default function Overline({
  children,
  className,
  niveau,
}: {
  children: ReactNode;
  className?: string;
  /** rang du titre dans le document ; sans lui, le surtitre reste du texte */
  niveau?: 2 | 3;
}) {
  const style = cx('text-micro font-sans-medium uppercase tracking-[1.4px] text-muted2', className);

  if (niveau) {
    return (
      <Titre niveau={niveau} className={style}>
        {children}
      </Titre>
    );
  }

  return <Text className={style}>{children}</Text>;
}
