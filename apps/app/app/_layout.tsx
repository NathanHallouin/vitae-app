/**
 * Racine de l'application : polices, thème, profil, et la pile de navigation.
 *
 * Sur la navigation instantanée, trois décisions se prennent ici et ne se rattrapent pas ailleurs :
 *
 * 1. `activityEnabled` endort les écrans enfouis sous deux autres dans la pile. Ils restent montés —
 *    donc leur réaffichage est immédiat — mais leurs effets sont coupés, ce qui libère le fil
 *    principal pour l'animation de transition. Celui du dessous, lui, reste éveillé : le geste de
 *    retour le découvre avant de l'avoir choisi.
 * 2. Le splash n'est masqué qu'une fois les polices chargées. Sans cela, le premier écran s'affiche
 *    en police système puis saute quand la Bricolage Grotesque arrive : un défaut que l'œil lit comme de
 *    la lenteur, alors même que tout est déjà là.
 * 3. Les fournisseurs de contexte sont au-dessus de la pile, jamais dans un écran. Un fournisseur
 *    posé dans un écran se démonterait à chaque navigation, et le profil serait relu à chaque fois.
 *
 * La barre des sections est posée **ici**, à côté de la pile et non dedans. C'est ce qui la rend
 * permanente : portée par le navigateur d'onglets, elle disparaissait dès qu'on ouvrait une fiche
 * de recette ou une notion — deux routes de la pile — et l'écran se retrouvait sans aucun chemin
 * de retour.
 */

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppHeader from '@/components/layout/AppHeader';
import BarreSections from '@/components/layout/BarreSections';
import EcranErreur from '@/components/screens/EcranErreur';
import { useNavEnHaut } from '@/lib/largeur';
import { usePolices } from '@/lib/polices';
import { relacher, retenir } from '@/lib/splash';
import ProfileProvider from '@/state/ProfileProvider';
import ColorModeProvider, { useColorMode } from '@/theme/ColorMode';
import { MOTION, useMotionReduite } from '@/theme/motion';
import { usePalette } from '@/theme/palette';
import '../global.css';
import PleinEcran from '@/components/layout/PleinEcran';

/**
 * Ce qu'Expo Router affiche quand un écran lève pendant son rendu, à la place d'une page blanche.
 *
 * Exporté d'ici et non de chaque route : il couvre aussi les fournisseurs et la navigation. C'est
 * pourquoi `EcranErreur` n'emploie aucun contexte — il s'affiche quand ils viennent de tomber.
 */
export { EcranErreur as ErrorBoundary };

// Le splash reste tant que les polices ne sont pas prêtes ; l'appel doit précéder le premier rendu.
// Sur le web, `splash.web.ts` ne fait rien — la distinction passe par le fichier que Metro choisit,
// et non par un test de plateforme, comme partout ailleurs dans ce dépôt.
retenir();

/**
 * La pile, à l'intérieur du fournisseur de thème.
 *
 * Séparée du composant racine parce qu'elle a besoin de `usePalette`, qui n'existe qu'une fois
 * `ColorModeProvider` monté. Un composant ne peut pas consommer un contexte qu'il fournit lui-même.
 */
function Navigation() {
  const palette = usePalette();
  const { mode } = useColorMode();
  const reduite = useMotionReduite();
  const haut = useNavEnHaut();

  return (
    <View className="flex-1 bg-bg">
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        activityEnabled
        screenOptions={{
          // L'en-tête est porté par la pile, pas par les onglets : les recettes, l'accueil et la
          // confidentialité vivent hors des onglets, et se retrouvaient sans aucune navigation —
          // sur le site, une recette ouverte depuis un moteur de recherche était un cul-de-sac.
          // Il n'existe que sur écran large : `headerShown` suit le même seuil que lui, sans quoi
          // la pile réserverait sur un téléphone la place d'un en-tête qui ne rend rien.
          headerShown: haut,
          header: () => <AppHeader />,
          // Depuis Expo Router 58, l'en-tête d'iOS 26 est transparent par défaut et le contenu passe
          // dessous. Le nôtre a un fond plein : l'écran doit commencer sous lui.
          headerTransparent: false,
          contentStyle: { backgroundColor: palette.bg },
          /**
           * La pile native rend les transitions au niveau du système : elles ne passent pas par le
           * fil JavaScript, et restent donc fluides même pendant un recalcul.
           *
           * Le glissement latéral dit la hiérarchie — on entre dans un détail, on en ressort par
           * la gauche. Le réglage « moins de mouvement » le remplace par rien du tout : ralentir
           * une translation ne règle pas le problème qu'elle pose.
           */
          animation: reduite ? 'none' : 'slide_from_right',
          animationDuration: MOTION.normal,
        }}
      >
        <Stack.Screen name="(tabs)" />
        {/* L'accueil n'est pas un détail dont on ressort : il se substitue, il ne glisse pas. */}
        <Stack.Screen name="index" options={{ animation: reduite ? 'none' : 'fade' }} />
        <Stack.Screen name="recettes/index" />
        <Stack.Screen name="recettes/[slug]" />
        <Stack.Screen name="recettes/courses" />
        <Stack.Screen name="comprendre/index" />
        <Stack.Screen name="comprendre/[slug]" />
        <Stack.Screen name="reglages" />
        <Stack.Screen name="confidentialite" />
      </Stack>
      <BarreSections />
    </View>
  );
}

export default function RootLayout() {
  /**
   * En natif seulement, l'arbre attend les polices.
   *
   * Le splash tient l'écran pendant ce temps : il n'y a donc pas d'écran blanc, et pas non plus de
   * saut de police quand la Bricolage Grotesque arrive après coup — un défaut que l'œil lit comme de la
   * lenteur alors que tout est déjà là.
   *
   * Sur le web, `usePolices` rend `true` sans rien charger : les coupes sont déclarées en
   * `@font-face` dans le document, donc demandées par le navigateur pendant l'analyse du HTML.
   * Attendre y serait de toute façon une faute — les pages sont pré-rendues par Node, où aucune
   * police ne se charge jamais, et l'arbre livrerait un fichier HTML vide.
   */
  const ready = usePolices();

  useEffect(() => {
    if (ready) relacher();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Plein écran sur Android : les boutons de navigation sont masqués. Sans effet ailleurs. */}
      <PleinEcran />
      <SafeAreaProvider>
        <ColorModeProvider>
          <ProfileProvider>
            <Navigation />
          </ProfileProvider>
        </ColorModeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
