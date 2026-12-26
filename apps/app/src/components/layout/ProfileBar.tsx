import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useProfile } from '@/state/ProfileProvider';

/**
 * Rappel discret de ce sur quoi les chiffres sont calculés, présent sur « Aujourd'hui » et sur
 * chaque page de détail.
 *
 * Il ne garde que ce qui change souvent, à commencer par le poids, puisque c'est lui qu'on vient corriger. Le
 * détail se lit sur l'écran du profil, à une touche.
 */
export default function ProfileBar() {
  const { profile, age, metrics } = useProfile();
  const router = useRouter();
  if (!profile || !metrics) return null;

  const court = [
    `${profile.poids} kg`,
    profile.sexe === 'homme' ? 'Homme' : 'Femme',
    age === null ? null : `${age} ans`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View className="mb-4 flex-row items-center justify-between gap-2">
      <Text className="font-sans min-w-0 flex-1 text-small text-muted2">Calculé pour {court}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Modifier mon profil"
        onPress={() => router.navigate('/profil')}
        className="flex-none rounded-full px-3 py-2 active:bg-primary-tint"
      >
        <Text className="font-sans-medium text-small text-lien underline">Modifier</Text>
      </Pressable>
    </View>
  );
}
