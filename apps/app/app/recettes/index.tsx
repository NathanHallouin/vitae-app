import {
  aDesCriteres,
  type Criteres,
  chercherRecettes,
  dureeTotale,
  favorisConnus,
  getAllRecipes,
  nombreDePhotos,
} from '@vitae/content';
import { compteurCourses, TEXTES_COURSES } from '@vitae/core/courses';
import { TEXTES_FAVORIS } from '@vitae/core/menu';
import { SITE_URL } from '@vitae/core/site';
import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import FiltresRecettes from '@/components/recette/FiltresRecettes';
import { useListeDeCourses } from '@/components/recette/useListeDeCourses';
import VisuelRecette from '@/components/recette/VisuelRecette';
import Icon from '@/components/ui/Icon';
import IllustrationAucuneRecette from '@/components/ui/illustrations/IllustrationAucuneRecette';
import IllustrationRecettes from '@/components/ui/illustrations/IllustrationRecettes';
import Page, { useColumns, useLarge } from '@/components/ui/Page';
import { Button, Card } from '@/components/ui/primitives';
import Titre from '@/components/ui/Titre';
import { metadonnees } from '@/lib/metadonnees';
import { versRoute } from '@/lib/route';
import { useProfile } from '@/state/ProfileProvider';
import { usePalette } from '@/theme/palette';

const SEO: SeoProps = {
  title: 'Recettes équilibrées, avec leurs calories et leurs protéines',
  description:
    'Des recettes simples, avec le nombre de calories et de protéines par portion. De quoi remplir vos repères de la journée sans peser chaque aliment.',
  canonical: `${SITE_URL}/recettes`,
};

/** Lu par l'export statique ; voir `lib/metadonnees.ts`. */
export function generateMetadata() {
  return metadonnees(SEO);
}

/**
 * Index des recettes, avec recherche et filtres.
 *
 * La liste est connue à la compilation : `getAllRecipes()` lit un tableau déjà en mémoire, donc
 * l'écran s'ouvre sans requête ni attente, et l'export web en fait un fichier HTML complet.
 *
 * La recherche est du même bois. Elle parcourt soixante-deux entrées en mémoire, à chaque frappe,
 * sans que cela se voie : ni moteur d'index, ni délai d'attente avant de lancer la requête. Les
 * deux seraient de la sur-ingénierie à cette taille, et ajouteraient une latence là où il n'y en a
 * aucune.
 *
 * Les critères vivent dans l'état du composant, pas dans l'adresse. C'est un choix : la page livrée
 * à un moteur de recherche doit contenir les soixante-deux recettes, et une adresse filtrée
 * n'apporterait rien à qui la reçoit — il cherchera de toute façon autre chose.
 */
export default function RecettesIndex() {
  const toutes = getAllRecipes();
  const colonnes = useColumns(3);
  const large = useLarge();

  /**
   * Le catalogue montre des photos quand elles y sont **toutes**, et pas avant.
   *
   * Une rangée où deux cartes portent une photo et la troisième non ne se lit pas comme un
   * catalogue en cours de constitution : elle se lit comme une carte cassée. Les hauteurs
   * divergent, le texte de l'une commence là où l'autre a son image, et l'œil cherche ce qui
   * manque. Reculer le seuil à « toutes » est le seul état qui n'ait jamais l'air d'un accident.
   *
   * La fiche, elle, n'attend pas : une photo ajoutée aujourd'hui s'y voit aujourd'hui. Ajouter les
   * photos par sept reste donc payant tout de suite, sans que le catalogue en pâtisse.
   */
  const photosCompletes = nombreDePhotos() >= toutes.length;
  const [saisis, setCriteres] = useState<Criteres>({});
  const { favoris } = useProfile();
  const courses = useListeDeCourses();
  const palette = usePalette();

  /**
   * Les critères saisis, plus ce que l'appareil sait : les recettes gardées.
   *
   * Elles passent en tête de la liste, et « Mes recettes » ne montre qu'elles. Rien de cela n'est
   * dans le fichier livré : au pré-rendu et au premier rendu du navigateur la liste est vide, et
   * les soixante-deux recettes sortent dans l'ordre du catalogue.
   *
   * « Mes recettes » est déduit et non rangé tel quel : oublier sa dernière recette gardée pendant
   * que la pastille est active la ferait disparaître en laissant la page vide, sans rien pour la
   * décocher. Sans recette gardée, le critère ne vaut donc plus. Et ne comptent que celles qui
   * existent encore (`favorisConnus`) : une recette retirée du catalogue reste dans le stockage.
   */
  const gardees = useMemo(() => favorisConnus(toutes, favoris), [toutes, favoris]);
  const criteres = useMemo<Criteres>(
    () => ({
      ...saisis,
      favoris: gardees,
      seulementFavoris: Boolean(saisis.seulementFavoris) && gardees.length > 0,
    }),
    [saisis, gardees],
  );

  const recettes = useMemo(() => chercherRecettes(toutes, criteres), [toutes, criteres]);

  return (
    <>
      <Seo {...SEO} />

      <Page>
        {/* Deux colonnes dès qu'il y a la place, comme l'accueil : l'illustration disparaît sous
            le seuil plutôt que de rétrécir, la largeur revenant alors au texte. */}
        <View className={large ? 'mb-8 flex-row items-center gap-12' : 'mb-8'}>
          <View className="min-w-0 flex-1">
            <Titre niveau={1} className="mb-[6px] font-display text-h1 leading-[44px] text-ink">
              Recettes
            </Titre>
            {/* Mesure bornée en points et non en `ch` : l'unité typographique n'existe pas en
                natif, où la borne serait silencieusement ignorée. */}
            <Text
              className="font-sans text-body leading-[26px] text-muted"
              style={{ maxWidth: 680 }}
            >
              Des recettes simples, avec leurs calories et leurs protéines par portion, pour remplir
              les repères de votre journée sans avoir à peser chaque aliment.
            </Text>
          </View>
          {large ? (
            <View className="w-[280px] flex-none">
              <IllustrationRecettes />
            </View>
          ) : null}
        </View>

        {/* Le chemin vers la liste de courses, quand il y a une liste. Vide, elle n'a pas besoin de
            porte d'entrée : on y arrive en y mettant un plat, depuis sa fiche ou depuis « Manger ».
            Absent du fichier livré, comme tout ce qui vient de l'appareil. */}
        {courses.plats.length > 0 ? (
          <Link href={versRoute('/recettes/courses')} asChild>
            <Pressable
              accessibilityRole="link"
              className="mb-4 flex-row flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-control border border-line bg-surface px-[14px] py-3 active:border-primary-ink"
            >
              <Text className="text-base font-sans-medium text-primary-ink">
                {TEXTES_COURSES.titre}
              </Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans text-small text-muted"
              >
                {compteurCourses(courses.plats.length, courses.articles)}
              </Text>
            </Pressable>
          </Link>
        ) : null}

        <FiltresRecettes
          criteres={criteres}
          onChange={setCriteres}
          resultats={recettes.length}
          total={toutes.length}
          gardees={gardees.length}
        />

        {recettes.length === 0 ? (
          <Card className="items-start gap-4 px-[18px] py-5">
            <View className="w-full items-center">
              <IllustrationAucuneRecette />
            </View>
            <Text className="font-sans text-base leading-[22px] text-muted">
              Aucune recette ne répond à ces critères. Retirez-en un : le filtre « Végétarien »
              écarte aussi le poisson, et les durées comptent la préparation en plus de la cuisson.
            </Text>
            <Button variant="outlined" onPress={() => setCriteres({})}>
              Tout effacer
            </Button>
          </Card>
        ) : (
          /* Grille plutôt que pile : en pleine largeur, chaque recette occupait un bandeau de
             1 400 px pour trois lignes de texte. Le rembourrage remplace `gap`, seul moyen de
             composer avec des largeurs en pourcentage sans recourir à `calc()`, absent en natif.

             `list` et `listitem` : soixante-deux recettes sont une liste, et le dire donne au
             lecteur d'écran son « 12 sur 62 » et au document un `<ul>` plutôt qu'un tas de
             `<div>`. Le style ne bouge pas — `react-native-web` neutralise déjà les puces et les
             retraits que le navigateur poserait. */
          <View role="list" className="flex-row flex-wrap" style={{ marginHorizontal: -8 }}>
            {recettes.map((r) => (
              <View
                key={r.slug}
                role="listitem"
                style={{ width: `${100 / colonnes}%`, paddingHorizontal: 8, paddingBottom: 16 }}
              >
                <Link href={`/recettes/${r.slug}`} asChild>
                  {/* `flex-1` et non `h-full`. Les deux visent la même chose — la carte remplit sa
                      case pour que deux voisines s'alignent en bas — mais `height: '100%'` exige
                      une hauteur de parent **définie**. Sur le web, la case est un élément flex
                      étiré par sa ligne, donc sa hauteur est connue et la règle marche. En natif,
                      dans une liste qui défile, elle ne l'est pas : la carte se résolvait alors
                      contre la hauteur de l'écran, et une seule remplissait toute la vue.
                      `flex-1` demande la même chose sans la supposer connue. */}
                  <Pressable accessibilityRole="link" className="flex-1">
                    <Card className="flex-1 overflow-hidden">
                      {/* `sizes` suit la grille : une colonne sous 680 points, deux jusqu'à
                          1000, trois au-delà — la carte fait donc environ un tiers de la colonne
                          de contenu, bornée à 1120. */}
                      {photosCompletes ? (
                        <VisuelRecette
                          slug={r.slug}
                          titre={r.titre}
                          categorie={r.categorie}
                          sizes="(max-width: 680px) 92vw, (max-width: 1000px) 46vw, 350px"
                          repli={false}
                        />
                      ) : null}
                      <View className="px-5 py-5">
                        {/* Le titre de la carte est celui de la recette : un niveau 2 sous le
                          « Recettes » de la page, ce qui donne un sommaire parcourable. */}
                        <Titre
                          niveau={2}
                          className="mb-1 text-option font-sans-medium text-primary-ink"
                        >
                          {r.titre}
                        </Titre>
                        {/* Une marque, pas un bouton : la carte entière est un lien, et un
                            contrôle dans un lien est du HTML invalide. On garde et on oublie
                            depuis la fiche. Le mot accompagne le cœur — le lien se lit « …,
                            Gardée » — et la marque ne repose pas sur la seule couleur. */}
                        {favoris.includes(r.slug) ? (
                          <View className="mb-2 flex-row items-center gap-[5px]">
                            <Icon name="coeur" size={13} color={palette.primaryInk} />
                            <Text className="text-caption font-sans-medium text-primary-ink">
                              {TEXTES_FAVORIS.gardee}
                            </Text>
                          </View>
                        ) : null}
                        <Text className="font-sans mb-3 flex-1 text-small leading-[19px] text-muted">
                          {r.description}
                        </Text>
                        <Text
                          style={{ fontVariant: ['tabular-nums'] }}
                          className="font-sans text-caption text-muted2"
                        >
                          {dureeTotale(r)} min · {r.kcal} kcal · {r.proteines} g de protéines par
                          portion
                        </Text>
                      </View>
                    </Card>
                  </Pressable>
                </Link>
              </View>
            ))}
          </View>
        )}

        {aDesCriteres(criteres) && recettes.length > 0 ? (
          <View className="mt-2 items-start">
            <Button variant="outlined" onPress={() => setCriteres({})}>
              Tout effacer
            </Button>
          </View>
        ) : null}
      </Page>
    </>
  );
}
