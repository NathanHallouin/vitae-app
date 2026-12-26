import { SITE_URL } from '@vitae/core/site';
import type { SeoProps } from '@/components/layout/SeoProps';

/** Le nom sous lequel l'export rend la page introuvable. */
export const CHEMIN_INTROUVABLE = '/+not-found';

/**
 * Les balises de la page introuvable, sorties de sa route.
 *
 * L'export d'Expo Router 58 tient `+not-found` pour une page interne et n'appelle pas son
 * `generateMetadata` : elle sortait sans titre et sans `noindex`, donc indexable avec un titre vide.
 * `+html.tsx` les pose à sa place, et ne peut pas importer une route sans embarquer son écran.
 */
export const SEO_INTROUVABLE: SeoProps = {
  title: 'Page introuvable',
  description:
    'Cette adresse n’existe pas ou n’existe plus. Revenir à l’accueil pour calculer son métabolisme de base.',
  canonical: `${SITE_URL}/`,
  noindex: true,
};
