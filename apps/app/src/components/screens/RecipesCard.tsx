import { platsMaison } from '@vitae/content';
import type { Metrics } from '@vitae/core/calc';
import type { GoalKey } from '@vitae/core/constants';
import { fmtPortions, kcal } from '@vitae/core/format';
import { eatingTips } from '@vitae/core/nutrition';
import {
  buildRecipeSuggestions,
  EXCLUSIONS,
  type Exclusion,
  REPAS_SANS_RECETTE,
  type Suggestion,
  snackKcal,
} from '@vitae/core/recipes';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/ui/Icon';
import { Bullet, Card, cx } from '@/components/ui/primitives';
import TitreCarte from '@/components/ui/TitreCarte';
import { versRoute } from '@/lib/route';
import { useProfile } from '@/state/ProfileProvider';
import { usePalette } from '@/theme/palette';

/**
 * Des plats à cuisiner plutôt qu'un menu fabriqué.
 *
 * Une liste d'aliments pesés au gramme près se lit bien mais ne se cuisine pas : personne n'ouvre
 * son frigo pour « 145 g de féculent complet cuit ».
 *
 * Toutes les propositions sont des recettes de l'application : rédigées, aux valeurs contrôlées,
 * avec leur écran de cuisine. Cette carte a longtemps complété par des recherches sur des sites
 * extérieurs ; elles ne sortaient plus pour aucun profil et sont parties. Ce qu'il en reste à
 * savoir : quand les filtres ne laissent rien pour un repas, plus rien ne comble, et la carte le
 * dit en une phrase plutôt que de montrer un repas vide.
 *
 * Les décalages de « changer » vivent dans l'état du composant, pas dans le profil : c'est le
 * geste d'une visite, pas une préférence à retenir. Les filtres, eux, sont enregistrés.
 */
export default function RecipesCard({ metrics, goal }: { metrics: Metrics; goal: GoalKey }) {
  const { profile, setExcluded } = useProfile();
  const [offsets, setOffsets] = useState<Record<string, number>>({});

  const excluded = profile?.excluded ?? [];
  const meals = buildRecipeSuggestions(metrics, goal, platsMaison(), { excluded, offsets });
  const tips = eatingTips(metrics);
  const collation = snackKcal(metrics);

  const basculer = (key: Exclusion) => {
    setExcluded(excluded.includes(key) ? excluded.filter((e) => e !== key) : [...excluded, key]);
    // Changer un filtre rebat les cartes : garder les décalages ferait sauter des plats au hasard.
    setOffsets({});
  };

  const changer = (slotKey: string) =>
    setOffsets((o) => ({ ...o, [slotKey]: (o[slotKey] ?? 0) + 1 }));

  return (
    <Card className="px-5 py-5">
      <TitreCarte className="mb-1">Des recettes pour ces repères</TitreCarte>
      <Text className="font-sans mb-5 text-base leading-[22px] text-muted">
        Nos recettes, choisies pour tomber près de vos {kcal(metrics.target)} kcal et de vos besoins
        en protéines, sans jamais servir deux fois le même ingrédient dans la journée. Touchez-en
        une pour l’ouvrir, ou « changer » pour une autre proposition.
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

            {meal.recipes.length === 0 ? (
              <Text className="font-sans text-small leading-[20px] text-muted">
                {REPAS_SANS_RECETTE}
              </Text>
            ) : (
              <View className="gap-3">
                {meal.recipes.map((recipe) => (
                  <Proposition
                    key={recipe.slotKey}
                    recipe={recipe}
                    onChange={() => changer(recipe.slotKey)}
                  />
                ))}
              </View>
            )}
          </View>
        ))}
      </View>

      <Text className="font-sans mt-5 text-small leading-[22px] text-muted">
        Ces trois repas couvrent environ 90 % de votre journée. Il reste {kcal(collation)} kcal pour
        une collation : un fruit, un yaourt, une poignée d’amandes. Rien à calculer.
      </Text>

      <View className="mt-5 gap-[10px]">
        {tips.map((tip) => (
          <Bullet key={tip}>{tip}</Bullet>
        ))}
      </View>
    </Card>
  );
}

/**
 * Une proposition : la recette, qui est un lien, et « changer », qui est un bouton posé à côté.
 *
 * À côté et non dedans. La carte entière ouvrait la recette et portait le bouton en son sein, deux
 * `Pressable` imbriqués : sur le site, cela donnait un contrôle dans un lien, que le HTML interdit
 * et qu'un lecteur d'écran annonce mal. Et le lien n'en était pas un — un `Pressable` qui appelle
 * le routeur sort en `<div>`, sans adresse à copier ni clic milieu (voir `docs/pieges.md`).
 */
function Proposition({ recipe, onChange }: { recipe: Suggestion; onChange: () => void }) {
  const palette = usePalette();
  const portions = `${fmtPortions(recipe.portions)} portion${recipe.portions > 1 ? 's' : ''}`;

  return (
    <View className="gap-[10px] rounded-control border border-line p-[14px]">
      <Link href={versRoute(`/recettes/${recipe.slug}`)} asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${recipe.title} — ouvrir la recette`}
          className="gap-[6px] active:opacity-70"
        >
          <Text className="text-base font-sans-medium leading-[20px] text-primary-ink">
            {recipe.title}
          </Text>

          <Text
            style={{ fontVariant: ['tabular-nums'] }}
            className="font-sans text-small text-muted"
          >
            environ {kcal(recipe.kcal)} kcal · {recipe.prot} g de protéines par portion
          </Text>

          {recipe.portions !== 1 ? (
            <Text className="font-sans text-caption text-muted2">
              Comptez {portions} pour ce repas, soit {kcal(recipe.totalKcal)} kcal et{' '}
              {recipe.totalProt} g de protéines.
            </Text>
          ) : null}

          {recipe.missingKcal > 0 ? (
            <Text className="font-sans text-caption text-muted2">
              Il manquera {kcal(recipe.missingKcal)} kcal pour le repère de ce repas : ajoutez du
              pain, du riz ou un laitage plutôt qu’une portion de plus.
            </Text>
          ) : null}
        </Pressable>
      </Link>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Proposer un autre plat à la place de « ${recipe.title} »`}
        onPress={onChange}
        className="flex-row items-center gap-[6px] self-start rounded-full border border-line bg-surface px-[10px] py-[5px] active:border-primary-ink"
      >
        <Icon name="rotation" size={13} color={palette.muted} />
        <Text className="text-caption font-sans-medium text-muted">Changer</Text>
      </Pressable>
    </View>
  );
}
