import {
  adressePhoto,
  type Block,
  dureeISO,
  dureeTotale,
  getRecipe,
  getRecipeSlugs,
  photoDe,
  platsMaison,
  type Recipe,
} from '@vitae/content';
import { choixValides, lireRepas, partDuRepas, repasPossibles } from '@vitae/core/menu';
import type { CleRepas } from '@vitae/core/recipes';
import { SITE_NAME, SITE_URL } from '@vitae/core/site';
import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import BoutonGarder from '@/components/recette/BoutonGarder';
import RecetteAtelier, { GarderEcranAllume } from '@/components/recette/RecetteAtelier';
import VisuelRecette from '@/components/recette/VisuelRecette';
import VotrePart from '@/components/recette/VotrePart';
import Page, { useLarge } from '@/components/ui/Page';
import Titre from '@/components/ui/Titre';
import { metadonnees } from '@/lib/metadonnees';
import { useProfile } from '@/state/ProfileProvider';

/**
 * Toutes les recettes sont connues à la compilation : l'export web produit un fichier HTML par
 * recette, et l'application native ouvre l'écran sans le moindre accès disque.
 */
export function generateStaticParams(): Array<{ slug: string }> {
  return getRecipeSlugs().map((slug) => ({ slug }));
}

/**
 * Données structurées schema.org `Recipe`.
 *
 * C'est le levier SEO principal d'un site de recettes : c'est lui qui déclenche les résultats
 * enrichis (photo, durée, calories) plutôt qu'un simple lien bleu. Les champs viennent du
 * frontmatter et des étapes du Markdown, donc la page et le balisage ne peuvent pas diverger.
 */
function donneesStructurees(recette: Recipe): Record<string, unknown> {
  const photo = photoDe(recette.slug);

  return {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: recette.titre,
    description: recette.description,
    datePublished: recette.publiee,
    author: { '@type': 'Organization', name: SITE_NAME },
    // Google en fait un critère de résultat enrichi : sans image, la fiche ne peut pas prétendre
    // à la vignette. On n'annonce que ce qui existe — une adresse en 404 vaut moins que rien.
    ...(photo ? { image: [`${SITE_URL}${adressePhoto(photo.slug, 1600, 'webp')}`] } : {}),
    recipeCategory: recette.categorie,
    recipeCuisine: 'Française',
    prepTime: dureeISO(recette.preparation),
    cookTime: dureeISO(recette.cuisson),
    totalTime: dureeISO(dureeTotale(recette)),
    recipeYield: `${recette.portions} portion${recette.portions > 1 ? 's' : ''}`,
    recipeIngredient: recette.ingredients,
    recipeInstructions: recette.etapes.map((texte, i) => ({
      '@type': 'HowToStep',
      position: i + 1,
      text: texte,
    })),
    nutrition: {
      '@type': 'NutritionInformation',
      servingSize: '1 portion',
      calories: `${recette.kcal} kcal`,
      proteinContent: `${recette.proteines} g`,
    },
  };
}

function seoDe(recette: Recipe): SeoProps {
  return {
    title: `${recette.titre} : ${recette.kcal} kcal et ${recette.proteines} g de protéines`,
    description: recette.description,
    canonical: `${SITE_URL}/recettes/${recette.slug}`,
    image: `${SITE_URL}/og/${recette.slug}.png`,
    jsonLd: donneesStructurees(recette),
  };
}

/** Lu par l'export statique ; voir `lib/metadonnees.ts`. */
export function generateMetadata(_requete: unknown, { slug }: Record<string, string | string[]>) {
  const recette = getRecipe(String(slug));
  return recette ? metadonnees(seoDe(recette)) : null;
}

export default function RecettePage() {
  const { slug, repas: repasDemande } = useLocalSearchParams<{ slug: string; repas?: string }>();
  const recette = getRecipe(slug ?? '');
  const large = useLarge();
  const { metrics, profile, menu, choisirPlat, libererPlat, verifierLeJour } = useProfile();

  // « Au menu de ce déjeuner » ne vaut que pour aujourd'hui. Arriver ici après minuit, sans être
  // repassé par « Manger », affichait encore le plat d'hier comme retenu.
  useFocusEffect(
    useCallback(() => {
      verifierLeJour();
    }, [verifierLeJour]),
  );

  /**
   * Le repas pour lequel la part est calculée.
   *
   * « Manger » l'indique dans l'adresse (`?repas=soir`) ; sinon c'est le premier repas auquel la
   * recette se prête. L'adresse n'est lue que dans un effet, jamais au premier rendu : le fichier
   * livré a été produit sans paramètre, et un premier rendu qui en tiendrait compte ne lui
   * ressemblerait plus — React refuserait l'hydratation. C'est la même retenue que pour le profil.
   */
  const moment = recette?.moment ?? 'plat';
  const [repas, setRepas] = useState<CleRepas>(() => repasPossibles(moment)[0]);
  useEffect(() => {
    setRepas(lireRepas(repasDemande, moment));
  }, [repasDemande, moment]);

  if (!recette) {
    return (
      <View className="flex-1 items-center justify-center gap-4 bg-bg p-6">
        <Text className="font-display text-h3 text-ink">Cette recette n’existe pas</Text>
        <Link href="/recettes" className="text-base font-sans-medium text-primary-ink">
          Voir toutes les recettes
        </Link>
      </View>
    );
  }

  const part = metrics
    ? partDuRepas({ kcal: recette.kcal, prot: recette.proteines }, metrics, repas)
    : null;
  const auMenu = menu[repas] === recette.slug;
  // La question est posée à la fonction qui trie le menu enregistré, et non refaite ici : la fiche
  // ne doit jamais offrir de retenir un plat que « Manger » libérerait à la visite suivante.
  const permise =
    choixValides({ [repas]: recette.slug }, platsMaison(), profile?.excluded ?? [])[repas] !==
    undefined;
  const total = dureeTotale(recette);
  const reperes = [
    { t: 'Préparation', v: `${recette.preparation} min` },
    { t: 'Cuisson', v: `${recette.cuisson} min` },
    { t: 'En tout', v: `${total} min` },
    { t: 'Par portion', v: `${recette.kcal} kcal · ${recette.proteines} g de protéines` },
  ];

  return (
    <>
      <Seo {...seoDe(recette)} />
      <GarderEcranAllume />

      <Page>
        <View className="mb-6 flex-row">
          <Link href="/recettes" className="text-small text-primary-ink">
            Recettes
          </Link>
          <Text className="shrink font-sans text-small text-muted2"> · {recette.categorie}</Text>
        </View>

        {/* Titre, description et repères d'un côté ; l'illustration de l'autre, sur grand écran
            seulement. Elle suit la catégorie de la recette : un soleil levant le matin, une
            assiette pour un plat. Une seule image pour les soixante-deux fiches ne dirait rien. */}
        <View className={large ? 'flex-row-reverse items-start gap-10' : ''}>
          {/* Le visuel vient **avant** le titre dans le document, et passe à droite sur grand
              écran par `flex-row-reverse`. Deux raisons de ne pas le mettre après : sur téléphone
              une photo de plat se regarde en premier, et surtout il était jusqu'ici enfermé dans
              un `large ?` — donc absent du HTML livré, où `useWindowDimensions()` vaut zéro. Le
              JSON-LD annonçait une image que la page ne montrait pas. */}
          <View className={large ? 'w-[260px] flex-none pt-2' : 'mb-6'}>
            <VisuelRecette
              slug={recette.slug}
              titre={recette.titre}
              categorie={recette.categorie}
              // Une largeur réelle par palier, et non une valeur d'exécution : le HTML livré doit
              // rester juste quelle que soit la fenêtre qui le reçoit.
              sizes="(max-width: 768px) 92vw, 260px"
              prioritaire
            />
          </View>

          <View className="min-w-0 flex-1">
            <Titre niveau={1} className="mb-3 font-display text-h1 leading-[44px] text-ink">
              {recette.titre}
            </Titre>
            <Text className="font-sans mb-5 text-body leading-[26px] text-muted">
              {recette.description}
            </Text>

            <BoutonGarder slug={recette.slug} className="mb-6" />

            <View className="mb-5 gap-2">
              {reperes.map((item) => (
                <View key={item.t} className="flex-row items-baseline gap-[6px]">
                  <Text className="font-sans text-small text-muted2">{item.t}</Text>
                  <Text
                    style={{ fontVariant: ['tabular-nums'] }}
                    className="text-small font-sans-medium text-ink"
                  >
                    {item.v}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>

        <Prose blocks={recette.introBlocks} className="mb-5" />

        <VotrePart
          moment={recette.moment}
          part={part}
          onRepas={setRepas}
          auMenu={auMenu}
          permise={permise}
          onMenu={() => (auMenu ? libererPlat(repas) : choisirPlat(repas, recette.slug))}
        />

        {/* `key` : une autre recette repart d'un sélecteur vierge et de cases décochées. */}
        <RecetteAtelier key={recette.slug} recette={recette} part={part} />

        <Prose blocks={recette.suiteBlocks} />
      </Page>
    </>
  );
}

/**
 * La prose libre d'une recette.
 *
 * Le site rendait le HTML produit par `marked` ; ici on met en page les blocs typés produits par
 * le même script de compilation. Deux niveaux suffisent — paragraphe et titre — parce que c'est
 * tout ce que les recettes emploient.
 */
function Prose({ blocks, className }: { blocks: Block[]; className?: string }) {
  if (blocks.length === 0) return null;
  return (
    <View className={className}>
      {blocks.map((bloc) =>
        bloc.type === 'h2' ? (
          // Le Markdown dit `##`, le document doit dire `h2` : le titre de la recette est le seul
          // niveau 1 de la page.
          <Titre key={bloc.text} niveau={2} className="mt-4 mb-2 font-display text-h3 text-ink">
            {bloc.text}
          </Titre>
        ) : (
          <Text key={bloc.text} className="font-sans mb-3 text-body leading-[26px] text-muted">
            {bloc.text}
          </Text>
        ),
      )}
    </View>
  );
}
