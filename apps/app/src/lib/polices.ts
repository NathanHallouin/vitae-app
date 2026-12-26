import { useFonts } from 'expo-font';

/**
 * Les polices, en natif : chargées par `expo-font` depuis les fichiers du paquet.
 *
 * Les coupes viennent de `assets/polices/`, recopiées par `tools/build-fonts.ts`. Importer
 * `@expo-google-fonts/bricolage-grotesque` serait plus court d'une ligne, mais embarquerait la famille
 * entière — le piège documenté dans `docs/pieges.md`, qui avait mis 7,7 Mo dans l'export du site.
 *
 * Le nom donné à chaque coupe est celui que `global.css` désigne : les changer ici sans
 * les changer là ferait retomber toute l'interface sur la police système, sans erreur.
 */
export function usePolices(): boolean {
  const [pretes] = useFonts({
    BricolageGrotesque_400Regular: require('../../assets/polices/BricolageGrotesque_400Regular.ttf'),
    BricolageGrotesque_600SemiBold: require('../../assets/polices/BricolageGrotesque_600SemiBold.ttf'),
    BricolageGrotesque_800ExtraBold: require('../../assets/polices/BricolageGrotesque_800ExtraBold.ttf'),
  });

  return pretes;
}
