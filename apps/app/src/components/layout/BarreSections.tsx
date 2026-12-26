import { SECTIONS, sectionDe } from '@vitae/core/nav';
import { Link, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/ui/Icon';
import { cx } from '@/components/ui/primitives';
import { useNavEnHaut } from '@/lib/largeur';
import { useMarges } from '@/lib/marges';
import { versRoute } from '@/lib/route';
import { usePalette } from '@/theme/palette';

/**
 * La barre du bas : quatre entrées, et la seule navigation permanente d'un téléphone.
 *
 * Elle vit dans la **racine** de l'application et non dans le navigateur d'onglets, ce qui n'est
 * pas un détail : les recettes et le cours sont des routes de la pile, et une barre portée par les
 * onglets disparaîtrait dès qu'on ouvre une fiche de recette — laissant l'écran sans chemin de
 * retour.
 *
 * L'entrée courante se reconnaît à trois choses à la fois : la pastille jaune derrière son icône,
 * la graisse de son libellé et sa couleur. La couleur seule ne marquerait rien pour qui ne la
 * distingue pas.
 *
 * « Aujourd'hui » ramène toujours à l'écran d'arrivée, y compris depuis une de ses pages de
 * détail. Elle a rouvert un temps le dernier écran vu ; c'était juste quand les quatre écrans
 * étaient des onglets de même rang, et faux depuis qu'ils s'ouvrent depuis un écran qui les
 * résume — une entrée de barre qui mène ailleurs que là où elle dit ne s'apprend pas.
 *
 * Au-dessus de `NAV_BREAKPOINT`, elle se retire au profit des mêmes sections dans l'en-tête. Elle
 * ne s'affiche pas non plus sur l'accueil : c'est une page de présentation, hors de toute section.
 */
export default function BarreSections() {
  const pathname = usePathname();
  const haut = useNavEnHaut();
  const marges = useMarges();
  const palette = usePalette();

  const section = sectionDe(pathname);

  if (haut || !section) return null;

  return (
    <View
      role="navigation"
      aria-label="Sections"
      className="bg-bg px-2 pt-1"
      // Le geste de retour d'iOS et la barre de navigation d'Android passent sous la barre : sans
      // ce dégagement, la dernière entrée touchée déclencherait l'un ou l'autre.
      style={{ paddingBottom: marges.bas }}
    >
      <View className="mb-2 flex-row rounded-[30px] bg-surface p-1">
        {SECTIONS.map((s) => {
          const actif = section.cle === s.cle;

          return (
            <Link key={s.cle} href={versRoute(s.racine)} asChild>
              <Pressable
                accessibilityRole="link"
                aria-current={actif ? 'page' : undefined}
                accessibilityLabel={s.label}
                // 52 points de haut : au-dessus de la cible tactile minimale, et la hauteur en
                // dessous de laquelle une barre du bas se touche de travers d'une seule main.
                className="min-h-[52px] flex-1 items-center justify-center gap-[2px] py-[6px]"
              >
                <View
                  className={cx(
                    'h-[30px] w-[52px] items-center justify-center rounded-full',
                    actif && 'bg-soleil',
                  )}
                >
                  <Icon
                    name={s.icon}
                    size={21}
                    color={actif ? palette.surSoleil : palette.muted2}
                  />
                </View>
                <Text
                  numberOfLines={1}
                  // L'approche resserrée fait tenir « Comprendre » dans un quart de 320 points.
                  className={cx(
                    'text-micro tracking-[-0.2px]',
                    actif ? 'font-sans-bold text-ink' : 'font-sans-medium text-muted2',
                  )}
                >
                  {s.label}
                </Text>
              </Pressable>
            </Link>
          );
        })}
      </View>
    </View>
  );
}
