import {
  type Article,
  estCoche,
  listeDeCourses,
  TEXTES_COURSES,
  texteAPartager,
} from '@vitae/core/courses';
import { enPortions } from '@vitae/core/menu';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Cochable from '@/components/ui/Cochable';
import { Button, Card } from '@/components/ui/primitives';
import Titre from '@/components/ui/Titre';
import { partagerTexte } from '@/lib/partage';
import { versRoute } from '@/lib/route';
import { useProfile } from '@/state/ProfileProvider';
import { useListeDeCourses } from './useListeDeCourses';

/**
 * La liste de courses : les plats qu'on va cuisiner, puis ce qu'il faut prendre.
 *
 * Les plats d'abord, parce que c'est d'eux que tout découle — en retirer un raccourcit la liste —
 * et parce qu'une liste d'ingrédients sans les plats en tête ne dit plus pourquoi il faut trois
 * oignons. Les articles ensuite, à cocher au fil du magasin ; ce qui ne se compte pas vient à part,
 * pour ne pas noyer « 600 g de bœuf » entre « Sel » et « Poivre ».
 *
 * Sans plat, la page invite. C'est aussi ce que contient le fichier livré : la liste vit sur
 * l'appareil et ne se lit qu'après l'hydratation.
 */
export default function ListeDeCourses() {
  const { courses, coursesDeSession, retirerDesCourses, cocherArticle, viderCourses } =
    useProfile();
  const { plats, liste } = useListeDeCourses();
  const [message, setMessage] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState(false);

  if (plats.length === 0) {
    return (
      <Card className="items-start gap-4 px-5 py-5">
        <Text className="font-sans text-base leading-[22px] text-muted">{TEXTES_COURSES.vide}</Text>
        <Button variant="outlined" href="/recettes">
          {TEXTES_COURSES.versRecettes}
        </Button>
      </Card>
    );
  }

  const retirer = (slug: string) => {
    // La liste telle qu'elle sera sans ce plat : c'est elle qui dit quelles coches gardent un sens.
    const sans = listeDeCourses(plats.filter((p) => p.slug !== slug));
    retirerDesCourses(slug, [...sans.comptes, ...sans.divers]);
    setMessage(null);
  };

  const partager = async () => {
    try {
      const issue = await partagerTexte(texteAPartager(liste, courses.faits), TEXTES_COURSES.titre);
      setMessage(issue === 'copie' ? TEXTES_COURSES.copie : null);
    } catch {
      setMessage(TEXTES_COURSES.partageImpossible);
    }
  };

  const ligne = (article: Article) => {
    const fait = estCoche(article, courses.faits);
    return (
      <Cochable
        key={article.cle}
        fait={fait}
        onPress={() => cocherArticle({ cle: article.cle, texte: article.texte }, !fait)}
        // D'où vient l'article ne se dit que s'il y a le choix : avec un seul plat, chaque ligne
        // répéterait son titre.
        detail={
          plats.length > 1 ? `${TEXTES_COURSES.pour} ${article.recettes.join(', ')}` : undefined
        }
      >
        {article.texte}
      </Cochable>
    );
  };

  return (
    <View className="gap-3">
      {coursesDeSession ? (
        <Text accessibilityRole="alert" className="font-sans text-small leading-[20px] text-muted">
          {TEXTES_COURSES.nonEnregistree}
        </Text>
      ) : null}

      <Card className="px-5 py-5">
        <Titre niveau={2} className="mb-2 font-display text-h3 text-ink">
          {TEXTES_COURSES.plats}
        </Titre>
        <View className="gap-3">
          {plats.map((plat) => (
            // Le titre est un lien, « Retirer » un bouton posé à côté : pas de contrôle dans un lien.
            <View key={plat.slug} className="flex-row flex-wrap items-center justify-between gap-2">
              <Link href={versRoute(`/recettes/${plat.slug}`)} asChild>
                <Pressable accessibilityRole="link" className="min-w-0 flex-1 active:opacity-70">
                  <Text className="text-base font-sans-medium leading-[20px] text-primary-ink">
                    {plat.titre}
                  </Text>
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="font-sans text-small text-muted"
                  >
                    {enPortions(plat.portions)}
                  </Text>
                </Pressable>
              </Link>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${TEXTES_COURSES.retirer} « ${plat.titre} » de la liste`}
                onPress={() => retirer(plat.slug)}
                className="rounded-full border border-line px-3 py-[6px] active:border-primary-ink"
              >
                <Text className="text-caption font-sans-medium text-muted">
                  {TEXTES_COURSES.retirer}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      </Card>

      {liste.comptes.length > 0 ? (
        <Card className="px-5 py-5">
          <Titre niveau={2} className="mb-2 font-display text-h3 text-ink">
            {TEXTES_COURSES.articles}
          </Titre>
          <View>{liste.comptes.map(ligne)}</View>
        </Card>
      ) : null}

      {liste.divers.length > 0 ? (
        <Card className="px-5 py-5">
          <Titre niveau={2} className="mb-2 font-display text-h3 text-ink">
            {TEXTES_COURSES.divers}
          </Titre>
          <View>{liste.divers.map(ligne)}</View>
        </Card>
      ) : null}

      <View className="mt-2 flex-row flex-wrap items-center gap-3">
        <Button variant="contained" onPress={partager}>
          {TEXTES_COURSES.partager}
        </Button>
        {confirmation ? null : (
          <Button variant="outlined" onPress={() => setConfirmation(true)}>
            {TEXTES_COURSES.vider}
          </Button>
        )}
      </View>

      {message ? (
        <Text accessibilityLiveRegion="polite" className="font-sans text-small text-muted">
          {message}
        </Text>
      ) : null}

      {/* Une question posée dans la page, pas une boîte de dialogue : la liste reste sous les
          yeux pendant qu'on décide, et il n'y a pas de piège à focus à gérer. */}
      {confirmation ? (
        <Card className="items-start gap-3 px-5 py-5">
          <Text accessibilityRole="alert" className="font-sans text-base leading-[22px] text-ink">
            {TEXTES_COURSES.confirmerVider}
          </Text>
          <View className="flex-row flex-wrap gap-3">
            <Button
              variant="contained"
              onPress={() => {
                viderCourses();
                setConfirmation(false);
                setMessage(null);
              }}
            >
              {TEXTES_COURSES.vider}
            </Button>
            <Button variant="outlined" onPress={() => setConfirmation(false)}>
              {TEXTES_COURSES.annuler}
            </Button>
          </View>
        </Card>
      ) : null}
    </View>
  );
}
