import { SITE_NAME, SITE_URL } from '@vitae/core/site';
import type { Metadata } from 'expo-router/server';
import type { SeoProps } from '@/components/layout/SeoProps';

/**
 * Les balises de tête d'une route, telles que l'export statique les écrit dans le HTML.
 *
 * Depuis Expo Router 58, ce que `Head` rend n'arrive plus dans le fichier livré : seulement dans le
 * navigateur, une fois le JavaScript chargé. Un robot qui n'en exécute pas aurait donc vu
 * quatre-vingt-dix pages sans titre ni canonique. C'est `generateMetadata`, exporté par chaque
 * route, qui remplit désormais le HTML ; il délègue ici pour que toutes disent la même chose.
 *
 * `Seo` reste nécessaire : à la navigation, plus aucun HTML n'est demandé, et c'est lui qui change
 * le titre de l'onglet. Les deux lisent le **même** objet `SeoProps`, déclaré une fois par route.
 * Une balise ajoutée d'un côté doit l'être de l'autre — `Seo.web.tsx` porte la liste jumelle.
 *
 * Le JSON-LD n'est pas ici : `Metadata` ne sait pas l'exprimer. `Seo` l'écrit dans le corps de page.
 */
export function metadonnees({ title, description, canonical, image, noindex }: SeoProps): Metadata {
  return {
    title,
    description,
    alternates: { canonical },
    ...(noindex ? { robots: 'noindex, follow' } : {}),
    openGraph: {
      type: 'website',
      title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      locale: 'fr_FR',
      // Les dimensions évitent que le réseau ne recadre pendant qu'il télécharge l'image.
      images: { url: image ?? `${SITE_URL}/og.png`, width: 1200, height: 630 },
    },
    twitter: { card: 'summary_large_image' },
  };
}
