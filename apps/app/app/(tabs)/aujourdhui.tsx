import { JOUR } from '@vitae/core/jour';
import { ROUTE_JOUR } from '@vitae/core/nav';
import { SITE_URL } from '@vitae/core/site';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import JourScreen from '@/components/screens/JourScreen';
import { metadonnees } from '@/lib/metadonnees';

/**
 * `noindex`, et absente du sitemap : cet écran n'a de contenu que pour qui a un profil, et un
 * profil ne quitte jamais l'appareil. Le fichier livré ne contient donc que l'invitation à
 * répondre aux quatre questions — une page que l'accueil remplit déjà mieux, et qu'un moteur de
 * recherche n'a aucune raison de proposer à sa place.
 */
const SEO: SeoProps = {
  title: `${JOUR.titre} : vos chiffres du jour`,
  description:
    'Combien manger aujourd’hui, combien bouger cette semaine, et où en est votre poids : vos repères du jour sur un seul écran.',
  canonical: `${SITE_URL}${ROUTE_JOUR}`,
  noindex: true,
};

/** Lu par l'export statique ; voir `lib/metadonnees.ts`. */
export function generateMetadata() {
  return metadonnees(SEO);
}

export default function Page() {
  return (
    <>
      <Seo {...SEO} />
      <JourScreen />
    </>
  );
}
