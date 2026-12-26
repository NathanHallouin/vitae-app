import { BOUGER_EXPLAINER } from '@vitae/core/explainers';
import { SITE_URL } from '@vitae/core/site';
import ResultScreen from '@/components/layout/ResultScreen';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import BougerScreen from '@/components/screens/BougerScreen';
import SuiteEcran from '@/components/screens/SuiteEcran';
import RunningDoodle from '@/components/ui/doodles/RunningDoodle';
import PageIntro from '@/components/ui/PageIntro';
import { metadonnees } from '@/lib/metadonnees';

const SEO: SeoProps = {
  title: 'Bouger pour dépenser plus : le quotidien et les séances',
  description:
    'Le mouvement du quotidien (NEAT) et les séances ne se règlent pas de la même façon. Ce que chacun apporte, et un programme au poids du corps sans matériel.',
  canonical: `${SITE_URL}/bouger`,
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
          title="Bouger"
          lead="Tout ne doit pas venir de l’assiette. Deux leviers, à ne pas confondre : ce que vous bougez dans la journée, et vos séances, sans salle ni matériel."
          illustration={<RunningDoodle />}
        />
        <BougerScreen />
        <SuiteEcran data={BOUGER_EXPLAINER} />
      </ResultScreen>
    </>
  );
}
