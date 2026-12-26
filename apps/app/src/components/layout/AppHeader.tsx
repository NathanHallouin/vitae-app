/**
 * L'en-tête : la marque et les quatre sections, **sur écran large seulement**.
 *
 * Sur un téléphone il n'y en a pas. Le haut de l'écran y est hors de portée du pouce, la barre du
 * bas porte déjà la navigation, et une bande de marque au-dessus de chaque écran prenait cinquante
 * points au contenu pour répéter un nom que l'on connaît. Chaque écran commence donc par son
 * propre titre, sous l'encoche que `Page` dégage.
 *
 * Au-dessus de `NAV_BREAKPOINT` l'argument s'inverse : le bas de la fenêtre est le point le plus
 * éloigné du regard comme du curseur, et la barre du bas se retire au profit de celle-ci. Ce sont
 * deux rendus du même plan (`SECTIONS`), pas deux navigations.
 */

import { SECTIONS, sectionDe } from '@vitae/core/nav';
import { Link, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Icon from '@/components/ui/Icon';
import { MAX_CONTENT } from '@/components/ui/Page';
import { cx } from '@/components/ui/primitives';
import { useNavEnHaut } from '@/lib/largeur';
import { useMarges } from '@/lib/marges';
import { versRoute } from '@/lib/route';
import { usePalette } from '@/theme/palette';

export default function AppHeader() {
  const marges = useMarges();
  const haut = useNavEnHaut();
  const pathname = usePathname();

  if (!haut) return null;

  const section = sectionDe(pathname);

  return (
    <View
      // `banner` sort un `<header>` sur le web : le lecteur d'écran peut sauter l'en-tête d'un
      // geste, et le document cesse d'être une pile de `<div>` indifférenciés.
      role="banner"
      className="bg-bg"
      style={{ paddingTop: marges.haut }}
    >
      {/* Le fond court jusqu'aux bords, la barre s'aligne sur la colonne de contenu : sur un
          écran large, une marque collée à l'angle et des liens à 1 400 px de là ne formaient plus
          un en-tête, mais deux éléments sans rapport. */}
      <View
        className="h-[72px] w-full flex-row items-center gap-3 self-center px-4"
        style={{ maxWidth: MAX_CONTENT }}
      >
        <Marque />
        <View
          role="navigation"
          aria-label="Sections"
          className="flex-none flex-row items-center gap-1 rounded-full bg-surface p-[5px]"
        >
          {SECTIONS.map((s) => {
            const actif = section?.cle === s.cle;
            return (
              <Link key={s.cle} href={versRoute(s.racine)} asChild>
                <Pressable
                  accessibilityRole="link"
                  aria-current={actif ? 'page' : undefined}
                  className={cx(
                    'rounded-full px-4 py-2',
                    actif ? 'bg-primary' : 'active:bg-surface2',
                  )}
                >
                  <Text
                    className={cx(
                      'text-base',
                      // La graisse change avec le fond : la couleur seule ne marque rien pour qui
                      // ne la distingue pas.
                      actif ? 'font-sans-medium text-on-primary' : 'font-sans text-muted',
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
    </View>
  );
}

/**
 * La marque : le soleil de l'icône, et le nom.
 *
 * Un lien vers l'accueil, comme le logo de n'importe quel site : sur un `Pressable` seul, le web
 * n'a ni clic milieu, ni adresse à copier, ni lien à faire suivre à un moteur de recherche.
 */
export function Marque() {
  const palette = usePalette();

  return (
    <Link href="/" asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel="Métabolisme de base, accueil"
        className="min-w-0 flex-1 flex-row items-center gap-3"
      >
        <View className="size-9 flex-none items-center justify-center rounded-full bg-tomate">
          <Icon name="flamme" size={20} color={palette.surTomate} />
        </View>
        <Text numberOfLines={1} className="shrink font-sans-bold text-option text-ink">
          Métabolisme de base
        </Text>
      </Pressable>
    </Link>
  );
}
