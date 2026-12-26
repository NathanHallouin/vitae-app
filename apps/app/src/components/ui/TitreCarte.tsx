import type { ReactNode } from 'react';
import { cx } from './primitives';
import Titre from './Titre';

/**
 * Le titre d'une carte : ce qu'elle contient, en gras et en bas de casse.
 *
 * Les cartes étaient coiffées d'un surtitre de 11 px en capitales grises. Il structurait le
 * document sans se lire : sur un écran de huit cartes, huit lignes grises de même poids ne disent
 * pas où l'on est. Un vrai titre — la coupe des chiffres, à 19 px — se lit en balayant l'écran du
 * pouce, ce qui est la façon dont un écran de téléphone se parcourt.
 *
 * `Overline` reste pour ce qu'il sait faire : annoncer un groupe à l'intérieur d'une carte.
 *
 * Toujours un titre de document, de niveau 2 par défaut : c'est le sommaire de l'écran.
 */
export default function TitreCarte({
  children,
  className,
  niveau = 2,
}: {
  children: ReactNode;
  className?: string;
  niveau?: 2 | 3;
}) {
  return (
    <Titre
      niveau={niveau}
      className={cx('font-sans-bold text-stat3 leading-[24px] text-ink', className)}
    >
      {children}
    </Titre>
  );
}
