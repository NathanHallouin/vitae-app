import { TEXTES_FAVORIS } from '@vitae/core/menu';
import { Pressable, Text } from 'react-native';
import Icon from '@/components/ui/Icon';
import { cx } from '@/components/ui/primitives';
import { useProfile } from '@/state/ProfileProvider';
import { usePalette } from '@/theme/palette';

/**
 * Garder une recette pour la retrouver : en tête du catalogue, et proposée d'abord sur « Manger ».
 *
 * Un interrupteur et non un bouton : il a deux états, et un lecteur d'écran doit annoncer lequel.
 * Le nom reste le même dans les deux — « Garder cette recette », activé ou non — parce qu'un nom
 * qui change avec l'état se lit comme un autre contrôle. À l'œil, c'est le mot qui change, pas
 * seulement la couleur.
 *
 * Il ne demande pas de profil : on peut garder dix recettes avant d'avoir rempli quoi que ce soit.
 * Dans le fichier livré il est toujours éteint — ce qui est gardé ne se lit qu'après l'hydratation,
 * comme tout ce qui vient de l'appareil.
 */
export default function BoutonGarder({ slug, className }: { slug: string; className?: string }) {
  const { favoris, basculerFavori } = useProfile();
  const palette = usePalette();
  const gardee = favoris.includes(slug);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={TEXTES_FAVORIS.garder}
      accessibilityState={{ checked: gardee }}
      onPress={() => basculerFavori(slug)}
      className={cx(
        'flex-row items-center gap-[6px] self-start rounded-full border px-[14px] py-[6px] active:opacity-70',
        gardee ? 'border-primary-ink bg-primary-tint' : 'border-line',
        className,
      )}
    >
      <Icon name="coeur" size={15} color={gardee ? palette.primaryInk : palette.muted} />
      <Text
        className={cx('text-small font-sans-medium', gardee ? 'text-primary-ink' : 'text-muted')}
      >
        {gardee ? TEXTES_FAVORIS.gardee : TEXTES_FAVORIS.action}
      </Text>
    </Pressable>
  );
}
