import { getRecipe, platsMaison } from '@vitae/content';
import type { Metrics } from '@vitae/core/calc';
import type { GoalKey } from '@vitae/core/constants';
import { aCuisinerPourLeMenu, TEXTES_COURSES } from '@vitae/core/courses';
import { kcal } from '@vitae/core/format';
import {
  introMenu,
  ligneDuPlat,
  phraseCollation,
  phraseManque,
  phrasesMenu,
  repasSansRecette,
  TEXTES_MENU,
  totalDuMenu,
} from '@vitae/core/menu';
import { eatingTips } from '@vitae/core/nutrition';
import {
  buildRecipeSuggestions,
  EXCLUSIONS,
  type Exclusion,
  REPAS_SANS_RECETTE,
  type Suggestion,
  snackKcal,
} from '@vitae/core/recipes';
import { Link, useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import AjoutCourses from '@/components/recette/AjoutCourses';
import Icon from '@/components/ui/Icon';
import { Bullet, Card, cx } from '@/components/ui/primitives';
import TitreCarte from '@/components/ui/TitreCarte';
import { versRoute } from '@/lib/route';
import { useProfile } from '@/state/ProfileProvider';
import { usePalette } from '@/theme/palette';

/**
 * Le menu du jour : pour chaque repas, deux propositions, et le plat qu'on en retient.
 *
 * Une liste d'aliments pesés au gramme près se lit bien mais ne se cuisine pas : personne n'ouvre
 * son frigo pour « 145 g de féculent complet cuit ». Cette carte propose donc des plats.
 *
 * Elle n'a longtemps fait que tirer au sort, et oubliait tout dès qu'on quittait la page : revenir
 * dix minutes plus tard, c'était retrouver les propositions de départ, et rien ne disait ce que
 * deux plats mis bout à bout représentaient. « Choisir » fixe un plat pour la journée — il est
 * enregistré avec sa date —, et le total de ce qui est choisi se lit face au repère.
 *
 * Ce total est une phrase, jamais une jauge : le menu est un projet de journée, pas un relevé de
 * ce qui a été mangé. Rien ne se remplit, et rien n'est gardé des jours passés.
 *
 * Toutes les propositions sont des recettes de l'application. Quand les filtres ne laissent rien
 * pour un repas, plus rien ne comble : la carte le dit en une phrase.
 *
 * Les décalages de « changer » vivent dans l'état du composant, pas dans le stockage : c'est le
 * geste d'une visite. Les filtres et le menu, eux, sont enregistrés.
 */
export default function RecipesCard({ metrics, goal }: { metrics: Metrics; goal: GoalKey }) {
  const {
    profile,
    setExcluded,
    menu,
    jourDuMenu,
    choisirPlat,
    libererPlat,
    verifierLeJour,
    favoris,
  } = useProfile();
  const [offsets, setOffsets] = useState<Record<string, number>>({});

  // Cet écran reste monté d'une visite à l'autre : y revenir après minuit doit repartir d'un menu
  // neuf et de nouvelles propositions.
  useFocusEffect(
    useCallback(() => {
      verifierLeJour();
    }, [verifierLeJour]),
  );

  const excluded = profile?.excluded ?? [];
  const meals = buildRecipeSuggestions(metrics, goal, platsMaison(), {
    excluded,
    offsets,
    jour: jourDuMenu,
    retenus: menu,
    favoris,
  });
  const total = totalDuMenu(meals, metrics);
  const phrases = total ? phrasesMenu(total) : null;
  const tips = eatingTips(metrics);

  // Ce qu'on cuisine pour chaque plat retenu : la recette entière, ou sa part si elle est plus
  // grande. C'est cela qui part sur la liste de courses, pas la portion et demie de l'assiette —
  // et un plat retenu à deux repas y compte pour les deux.
  const aCuisiner = aCuisinerPourLeMenu(
    meals.flatMap((meal) => (meal.retenu ? [meal.retenu] : [])),
    (slug) => getRecipe(slug)?.portions,
  );
  const collation = phraseCollation(snackKcal(metrics), repasSansRecette(meals));

  const basculer = (key: Exclusion) => {
    setExcluded(excluded.includes(key) ? excluded.filter((e) => e !== key) : [...excluded, key]);
    // Changer un filtre rebat les cartes : garder les décalages ferait sauter des plats au hasard.
    setOffsets({});
  };

  const changer = (slotKey: string) =>
    setOffsets((o) => ({ ...o, [slotKey]: (o[slotKey] ?? 0) + 1 }));

  return (
    <Card className="px-5 py-5">
      <TitreCarte className="mb-1">{TEXTES_MENU.titre}</TitreCarte>
      <Text className="font-sans mb-5 text-base leading-[22px] text-muted">
        {introMenu(metrics.target)}
      </Text>

      <View accessibilityLabel="Filtrer les ingrédients" className="mb-5 flex-row flex-wrap gap-2">
        {EXCLUSIONS.map((filtre) => {
          const actif = excluded.includes(filtre.key);
          return (
            <Pressable
              key={filtre.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: actif }}
              accessibilityLabel={filtre.label}
              onPress={() => basculer(filtre.key)}
              className={cx(
                'rounded-full border px-[14px] py-[6px]',
                actif ? 'border-primary-ink bg-primary-tint' : 'border-line',
              )}
            >
              <Text
                className={cx(
                  'text-small font-sans-medium',
                  actif ? 'text-primary-ink' : 'text-muted',
                )}
              >
                {filtre.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View className="gap-[22px]">
        {meals.map((meal) => (
          <View key={meal.cle}>
            <View className="mb-[10px] flex-row items-baseline justify-between gap-2">
              <Text className="text-option font-sans-medium text-ink">{meal.name}</Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="font-sans text-small text-muted2"
              >
                environ {kcal(meal.budget)} kcal
              </Text>
            </View>

            {meal.retenu ? (
              <Plat plat={meal.retenu} auMenu>
                <Geste
                  label={TEXTES_MENU.changerDAvis}
                  precision={TEXTES_MENU.precisions.changerDAvis(meal.retenu.title)}
                  onPress={() => libererPlat(meal.cle)}
                />
              </Plat>
            ) : meal.recipes.length === 0 ? (
              <Text className="font-sans text-small leading-[20px] text-muted">
                {REPAS_SANS_RECETTE}
              </Text>
            ) : (
              <View className="gap-3">
                {meal.recipes.map((plat) => (
                  <Plat key={plat.slotKey} plat={plat}>
                    <Geste
                      fort
                      label={TEXTES_MENU.choisir}
                      precision={TEXTES_MENU.precisions.choisir(plat.title)}
                      onPress={() => choisirPlat(meal.cle, plat.slug)}
                    />
                    <Geste
                      icone
                      label={TEXTES_MENU.changer}
                      precision={TEXTES_MENU.precisions.changer(plat.title)}
                      onPress={() => changer(plat.slotKey)}
                    />
                  </Plat>
                ))}
              </View>
            )}
          </View>
        ))}
      </View>

      {/* Le total n'apparaît qu'une fois un plat choisi : « 0 kcal sur 2 100 » se lirait comme un
          compteur à remplir. Tant qu'il reste un repas à choisir, la phrase le dit ; menu complet,
          c'est la collation qui prend la suite. */}
      {phrases ? (
        <View className="mt-5 rounded-control bg-surface2 px-[14px] py-3">
          <Text
            style={{ fontVariant: ['tabular-nums'] }}
            className="text-base font-sans-medium leading-[22px] text-ink"
          >
            {phrases.total}
          </Text>
          <Text className="font-sans mt-[2px] text-small leading-[20px] text-muted">
            {phrases.suite ?? collation}
          </Text>
          <AjoutCourses
            auMoins
            className="mt-3"
            plats={aCuisiner}
            libelle={TEXTES_COURSES.ajouterMenu}
          />
        </View>
      ) : null}

      {phrases && !phrases.suite ? null : (
        <Text className="font-sans mt-5 text-small leading-[22px] text-muted">{collation}</Text>
      )}

      <View className="mt-5 gap-[10px]">
        {tips.map((tip) => (
          <Bullet key={tip}>{tip}</Bullet>
        ))}
      </View>
    </Card>
  );
}

/**
 * Un plat : la recette, qui est un lien, et ses gestes, qui sont des boutons posés à côté.
 *
 * À côté et non dedans. La carte entière ouvrait la recette et portait un bouton en son sein, deux
 * `Pressable` imbriqués : sur le site, cela donnait un contrôle dans un lien, que le HTML interdit
 * et qu'un lecteur d'écran annonce mal. Et le lien n'en était pas un — un `Pressable` qui appelle
 * le routeur sort en `<div>`, sans adresse à copier ni clic milieu (voir `docs/pieges.md`).
 *
 * Le repas voyage dans l'adresse : la fiche s'ouvre sur la part de ce repas-ci, et non sur celle
 * du déjeuner par défaut.
 */
function Plat({
  plat,
  auMenu = false,
  children,
}: {
  plat: Suggestion;
  auMenu?: boolean;
  children: ReactNode;
}) {
  const palette = usePalette();
  const manque = phraseManque(plat.missingKcal);

  return (
    <View
      className={cx(
        'gap-[10px] rounded-control border p-[14px]',
        // Le plat choisi se distingue des propositions par son fond, et pas seulement par sa coche :
        // c'est l'état de la journée, il doit se lire d'un coup d'œil en faisant défiler la page.
        auMenu ? 'border-primary-ink bg-primary-tint' : 'border-line',
      )}
    >
      <Link href={versRoute(`/recettes/${plat.slug}?repas=${plat.repas}`)} asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${plat.title}${auMenu ? `, ${TEXTES_MENU.auMenu.toLowerCase()}` : ''} — ouvrir la recette`}
          className="gap-[6px] active:opacity-70"
        >
          {auMenu ? (
            <View className="flex-row items-center gap-[6px]">
              <Icon name="coche" size={14} color={palette.primaryInk} />
              <Text className="text-caption font-sans-medium text-primary-ink">
                {TEXTES_MENU.auMenu}
              </Text>
            </View>
          ) : null}

          <Text className="text-base font-sans-medium leading-[20px] text-primary-ink">
            {plat.title}
          </Text>

          <Text
            style={{ fontVariant: ['tabular-nums'] }}
            className={cx('font-sans text-small', auMenu ? 'text-primary-ink' : 'text-muted')}
          >
            {ligneDuPlat(plat)}
          </Text>

          {manque ? (
            <Text
              className={cx('font-sans text-caption', auMenu ? 'text-primary-ink' : 'text-muted2')}
            >
              {manque}
            </Text>
          ) : null}
        </Pressable>
      </Link>

      <View className="flex-row flex-wrap gap-2">{children}</View>
    </View>
  );
}

/** Un geste sur un plat. Le libellé est court ; la précision dit au lecteur d'écran sur quel plat. */
function Geste({
  label,
  precision,
  onPress,
  fort = false,
  icone = false,
}: {
  label: string;
  precision: string;
  onPress: () => void;
  /** le geste principal de la carte */
  fort?: boolean;
  icone?: boolean;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} : ${precision}`}
      onPress={onPress}
      className={cx(
        'flex-row items-center gap-[6px] rounded-full border bg-surface px-3 py-[6px] active:border-primary-ink',
        fort ? 'border-primary-ink' : 'border-line',
      )}
    >
      {icone ? <Icon name="rotation" size={13} color={palette.muted} /> : null}
      <Text
        className={cx('text-caption font-sans-medium', fort ? 'text-primary-ink' : 'text-muted')}
      >
        {label}
      </Text>
    </Pressable>
  );
}
