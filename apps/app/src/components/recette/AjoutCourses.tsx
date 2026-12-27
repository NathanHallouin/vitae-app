import { TEXTES_COURSES } from '@vitae/core/courses';
import type { Courses } from '@vitae/core/storage';
import { Link } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/ui/Icon';
import { cx } from '@/components/ui/primitives';
import { versRoute } from '@/lib/route';
import { useProfile } from '@/state/ProfileProvider';
import { usePalette } from '@/theme/palette';

/**
 * Mettre des plats sur la liste de courses — puis dire que c'est fait, et y mener.
 *
 * L'état ne se range nulle part : il se lit dans la liste. Les plats y sont, avec ces portions ?
 * Le bouton cède la place au constat et au lien. On change le nombre de portions sur la fiche ? Le
 * bouton revient, parce que la liste ne dit plus ce que l'écran montre — et l'ajout remplace alors
 * les portions au lieu de dédoubler le plat. Un message « ajouté ! » qui s'efface au bout de trois
 * secondes n'aurait dit ni l'un ni l'autre.
 *
 * Le libellé peut passer sur deux lignes : « Mettre ces plats sur la liste de courses » ne tient
 * pas en une à 320 px, et `Button` le couperait d'une ellipse.
 */
export default function AjoutCourses({
  plats,
  libelle,
  className,
}: {
  plats: Courses['plats'];
  libelle: string;
  className?: string;
}) {
  const { courses, ajouterAuxCourses } = useProfile();
  const palette = usePalette();

  if (plats.length === 0) return null;

  const dejaLa = plats.every((plat) =>
    courses.plats.some((p) => p.slug === plat.slug && p.portions === plat.portions),
  );

  if (dejaLa) {
    return (
      <View className={cx('flex-row flex-wrap items-center gap-x-3 gap-y-1', className)}>
        <View className="flex-row items-center gap-[6px]">
          <Icon name="coche" size={14} color={palette.primaryInk} />
          <Text className="font-sans text-small text-ink">{TEXTES_COURSES.ajoutee}</Text>
        </View>
        <Link href={versRoute('/recettes/courses')} asChild>
          <Pressable accessibilityRole="link" className="active:opacity-70">
            <Text className="text-small font-sans-medium text-primary-ink underline">
              {TEXTES_COURSES.voir}
            </Text>
          </Pressable>
        </Link>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => ajouterAuxCourses(plats)}
      className={cx(
        'max-w-full flex-row items-center gap-2 self-start rounded-full border border-primary-ink bg-surface px-[14px] py-[8px] active:bg-primary-tint',
        className,
      )}
    >
      <Icon name="plus" size={14} color={palette.primaryInk} />
      <Text className="shrink text-small font-sans-medium text-primary-ink">{libelle}</Text>
    </Pressable>
  );
}
