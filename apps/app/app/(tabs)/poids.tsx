import { SITE_URL } from '@vitae/core/site';
import PageDetail from '@/components/layout/PageDetail';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import PoidsScreen from '@/components/screens/PoidsScreen';
import { metadonnees } from '@/lib/metadonnees';

const SEO: SeoProps = {
  title: 'Quel poids viser, et en combien de temps',
  description:
    'Trois repères de poids calculés pour votre taille, la durée réaliste pour les atteindre, et ce à quoi s’attendre en chemin : paliers, variations d’eau, ralentissements.',
  canonical: `${SITE_URL}/poids`,
};

/** Lu par l'export statique ; voir `lib/metadonnees.ts`. */
export function generateMetadata() {
  return metadonnees(SEO);
}

export default function Page() {
  return (
    <>
      <Seo {...SEO} />
      <PageDetail
        titre="Mon poids"
        lead="Où vous pourriez aller, en combien de temps, et ce que la courbe ne montre pas."
      >
        <PoidsScreen />
      </PageDetail>
    </>
  );
}
