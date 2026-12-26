import { JOUR } from '@vitae/core/jour';
import { pageSuivante, ROUTE_JOUR } from '@vitae/core/nav';
import { Link, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/ui/Icon';
import { versRoute } from '@/lib/route';
import { usePalette } from '@/theme/palette';

/**
 * Le pied d'une page de détail : ce qu'on lit ensuite.
 *
 * Les quatre pages se lisent dans un ordre — manger, bouger, le poids, puis d'où sortent les
 * chiffres. Le dire à la fin de chacune en fait un parcours : on peut les enchaîner sans repasser
 * par « Aujourd'hui », et on sait à tout moment qu'il y a une suite et laquelle.
 *
 * L'ordre vient de `pageSuivante`, dans le métier. Il était écrit dans les textes du cours, un
 * renvoi par chapitre ; il suivait donc l'ordre du cours, qui n'est pas celui d'une journée.
 *
 * Après la dernière page il n'y a pas de suite à inventer : le pied ramène au point de départ.
 */
export default function SuiteEcran() {
  const palette = usePalette();
  const suivante = pageSuivante(usePathname());

  const href = suivante?.href ?? ROUTE_JOUR;
  const surtitre = suivante ? 'La suite' : 'Vous avez fait le tour';
  const label = suivante?.label ?? `Revenir à ${JOUR.titre}`;

  return (
    <Link href={versRoute(href)} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${surtitre} : ${label}`}
        className="mt-4 flex-row items-center gap-4 rounded-card bg-sauge px-5 py-4 active:opacity-80"
      >
        <View className="min-w-0 flex-1">
          <Text className="font-sans-medium text-micro uppercase tracking-[1.4px] text-sur-sauge">
            {surtitre}
          </Text>
          {/* `shrink` : en natif un texte ne rétrécit pas de lui-même. Sans lui, un libellé trop
              long pour l'écran pousse la flèche dehors au lieu de passer à la ligne. */}
          <Text className="mt-[2px] shrink font-sans-bold text-stat3 leading-[24px] text-sur-sauge">
            {label}
          </Text>
        </View>
        <View className="size-10 flex-none items-center justify-center rounded-full bg-sur-sauge">
          <Icon name="flecheDroite" size={18} color={palette.sauge} />
        </View>
      </Pressable>
    </Link>
  );
}
