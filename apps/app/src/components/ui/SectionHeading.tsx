import { Text, View } from 'react-native';
import { usePalette } from '@/theme/palette';
import Icon, { type IconName } from './Icon';
import Titre from './Titre';

/**
 * Tête de section à l'intérieur d'une page.
 *
 * Sert à séparer nettement deux registres qu'on confond facilement — sur « Bouger », le mouvement
 * du quotidien et les séances — sans en faire deux pages ni deux onglets.
 *
 * Elle doit se voir de loin : sur une page longue, c'est le seul repère qui dise qu'on a changé de
 * sujet. D'où le titre à la taille des titres de page et l'étiquette pleine au-dessus, qui porte
 * aussi une icône et un texte — la couleur seule ne nommerait rien.
 */
export default function SectionHeading({
  kicker,
  title,
  lead,
  icon,
}: {
  kicker: string;
  title: string;
  lead: string;
  icon?: IconName;
}) {
  const palette = usePalette();
  return (
    <View className="mt-6 px-1 pb-1">
      <View className="mb-3 flex-row items-center gap-2 self-start rounded-full bg-soleil py-[6px] pr-4 pl-3">
        {icon ? <Icon name={icon} size={16} color={palette.surSoleil} /> : null}
        {/* `shrink` : sans lui, une étiquette plus large que l'écran déborde au lieu de passer à
            la ligne. */}
        <Text className="shrink font-sans-medium text-caption text-sur-soleil">{kicker}</Text>
      </View>
      <Titre niveau={2} className="mb-2 font-display text-h2 leading-[32px] text-ink">
        {title}
      </Titre>
      <Text className="font-sans text-base leading-[22px] text-muted">{lead}</Text>
    </View>
  );
}
