import { Text, View } from 'react-native';
import Titre from './Titre';

/**
 * Le titre d'un écran et sa phrase d'accroche : de quoi parle cet écran, en une ligne.
 *
 * L'unique niveau 1 de la page — les cartes qui suivent sont des niveaux 2.
 */
export default function TitrePage({ titre, lead }: { titre: string; lead?: string }) {
  return (
    <View className="mb-6">
      <Titre niveau={1} className="font-display text-h1 leading-[38px] text-ink">
        {titre}
      </Titre>
      {lead ? (
        <Text className="mt-2 font-sans text-body leading-[24px] text-muted">{lead}</Text>
      ) : null}
    </View>
  );
}
