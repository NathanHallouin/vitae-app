import { ALIMENTATION_EXPLAINER } from '@vitae/core/explainers';
import { SITE_URL } from '@vitae/core/site';
import ResultScreen from '@/components/layout/ResultScreen';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import AlimentationScreen from '@/components/screens/AlimentationScreen';
import SuiteEcran from '@/components/screens/SuiteEcran';
import PlantDoodle from '@/components/ui/doodles/PlantDoodle';
import PageIntro from '@/components/ui/PageIntro';
import { metadonnees } from '@/lib/metadonnees';

const SEO: SeoProps = {
  title: 'Combien manger par jour : fourchette, protéines et répartition',
  description:
    'Combien de calories manger selon votre objectif, combien de protéines, de lipides et de glucides, et pourquoi une fourchette plutôt qu’un chiffre précis.',
  canonical: `${SITE_URL}/alimentation`,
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
          title="Ce que je mange"
          lead="Combien manger chaque jour pour aller dans le sens de votre objectif, et comment répartir ces calories."
          illustration={<PlantDoodle />}
        />
        <AlimentationScreen />
        <SuiteEcran data={ALIMENTATION_EXPLAINER} />
      </ResultScreen>
    </>
  );
}
