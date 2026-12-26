import { METABOLISME_EXPLAINER } from '@vitae/core/explainers';
import { SITE_URL } from '@vitae/core/site';
import ResultScreen from '@/components/layout/ResultScreen';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import MetabolismeScreen from '@/components/screens/MetabolismeScreen';
import SuiteEcran from '@/components/screens/SuiteEcran';
import MeditatingDoodle from '@/components/ui/doodles/MeditatingDoodle';
import PageIntro from '@/components/ui/PageIntro';
import { metadonnees } from '@/lib/metadonnees';

const SEO: SeoProps = {
  title: 'Métabolisme de base : ce que votre corps dépense au repos',
  description:
    'Comprendre votre métabolisme de base et votre dépense sur une journée : la formule de Mifflin-St Jeor, ce qui la fait varier, et ce que l’IMC dit vraiment.',
  canonical: `${SITE_URL}/metabolisme`,
};

/** Lu par l'export statique ; voir `lib/metadonnees.ts`. */
export function generateMetadata() {
  return metadonnees(SEO);
}

export default function Page() {
  return (
    <>
      <Seo {...SEO} />
      <ResultScreen>
        <PageIntro
          title="Mon métabolisme"
          lead="Ce que votre corps dépense sur une journée complète, et d’où vient cette dépense."
          illustration={<MeditatingDoodle />}
        />
        <MetabolismeScreen />
        <SuiteEcran data={METABOLISME_EXPLAINER} />
      </ResultScreen>
    </>
  );
}
