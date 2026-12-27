import { TEXTES_COURSES } from '@vitae/core/courses';
import { SITE_URL } from '@vitae/core/site';
import { Link } from 'expo-router';
import { Text, View } from 'react-native';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import ListeDeCourses from '@/components/recette/ListeDeCourses';
import Page from '@/components/ui/Page';
import Titre from '@/components/ui/Titre';
import { metadonnees } from '@/lib/metadonnees';

/**
 * `noindex`, et absente du sitemap : la liste vit sur l'appareil. Le fichier livré ne contient que
 * l'invitation à la remplir — une page qu'un moteur de recherche n'a aucune raison de proposer, et
 * qui ferait concurrence au catalogue sur le mot « recettes ».
 *
 * Elle est rangée sous `/recettes/` parce que c'est là qu'on la cherche. Le nom `courses` est donc
 * pris : `packages/content/src/slugs.ts` interdit à une recette de le porter.
 */
const SEO: SeoProps = {
  title: 'Liste de courses',
  description:
    'Les ingrédients des recettes que vous avez choisies, additionnés et à cocher au fil du magasin.',
  canonical: `${SITE_URL}/recettes/courses`,
  noindex: true,
};

/** Lu par l'export statique ; voir `lib/metadonnees.ts`. */
export function generateMetadata() {
  return metadonnees(SEO);
}

export default function CoursesPage() {
  return (
    <>
      <Seo {...SEO} />

      <Page>
        <View className="mb-6 flex-row">
          <Link href="/recettes" className="text-small text-primary-ink">
            Recettes
          </Link>
        </View>

        <Titre niveau={1} className="mb-3 font-display text-h1 leading-[44px] text-ink">
          {TEXTES_COURSES.titre}
        </Titre>
        <Text
          className="font-sans mb-6 text-body leading-[26px] text-muted"
          style={{ maxWidth: 680 }}
        >
          {TEXTES_COURSES.intro}
        </Text>

        <ListeDeCourses />
      </Page>
    </>
  );
}
