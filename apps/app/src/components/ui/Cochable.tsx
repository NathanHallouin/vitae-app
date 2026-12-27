import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePalette } from '@/theme/palette';
import Icon from './Icon';
import { cx } from './primitives';

/**
 * Ligne cochable : toute la ligne est la cible, on ne vise pas une case de 16 px.
 *
 * Née dans l'atelier d'une recette — ingrédients et étapes, le téléphone posé sur le plan de
 * travail —, elle sert aussi à la liste de courses, lue debout dans un rayon : le besoin est le
 * même, et deux cases à cocher qui ne se ressemblent pas dans la même rubrique se remarqueraient.
 */
export default function Cochable({
  fait,
  onPress,
  children,
  puce,
  detail,
}: {
  fait: boolean;
  onPress: () => void;
  children: ReactNode;
  /** numéro affiché tant que la case est vide, pour les étapes */
  puce?: number;
  /** une seconde ligne, plus discrète : d'où vient l'article d'une liste de courses */
  detail?: string;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: fait }}
      onPress={onPress}
      className={cx(
        'w-full flex-row items-start gap-3 rounded-control px-2 py-[10px] active:bg-surface2',
        // La ligne faite garde un fond, et pas seulement un texte barré : sur une liste de neuf
        // ingrédients lue à un mètre au-dessus d'un plan de travail, la rature seule se perd.
        fait && 'bg-surface2',
      )}
    >
      <View
        className={cx(
          'mt-[1px] size-6 flex-none items-center justify-center rounded-md border-2',
          fait ? 'border-primary-ink bg-primary-ink' : 'border-line-strong',
        )}
      >
        {fait ? (
          <Icon name="coche" size={15} color={palette.onPrimary} />
        ) : puce !== undefined ? (
          <Text
            style={{ fontVariant: ['tabular-nums'] }}
            className="text-caption font-sans-bold text-muted2"
          >
            {puce}
          </Text>
        ) : null}
      </View>
      <View className="min-w-0 flex-1">
        <Text
          className={cx(
            'font-sans text-body leading-[24px]',
            fait ? 'text-faint line-through' : 'text-ink',
          )}
        >
          {children}
        </Text>
        {detail ? (
          <Text className="font-sans text-caption leading-[18px] text-muted2">{detail}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}
