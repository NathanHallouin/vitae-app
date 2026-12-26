import { SITE_NAME, SITE_URL } from '@vitae/core/site';
import type { SeoProps } from './SeoProps';

/**
 * Les balises de tête d'une page, en éléments.
 *
 * Une fonction et non un composant : `Head` lit ses enfants un par un, et ne verrait pas ce qu'un
 * composant rendrait. Deux appelants — `Seo.web.tsx` à la navigation, et `+html.tsx` pour la seule
 * page dont l'export ignore les métadonnées. Les autres passent par `lib/metadonnees.ts`, qui dit la
 * même chose dans le vocabulaire d'Expo Router : une balise ajoutée ici doit l'être là-bas.
 */
export function balises({ title, description, canonical, image, noindex }: SeoProps) {
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      {noindex ? <meta name="robots" content="noindex, follow" /> : null}
      <meta property="og:type" content="website" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:locale" content="fr_FR" />
      <meta property="og:image" content={image ?? `${SITE_URL}/og.png`} />
      {/* Les dimensions évitent que le réseau ne recadre pendant qu'il télécharge l'image. */}
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:card" content="summary_large_image" />
    </>
  );
}
