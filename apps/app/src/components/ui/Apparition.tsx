import { Children, type ReactNode, useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { delaiCascade, MOTION, useMotionReduite } from '@/theme/motion';

/**
 * Les cartes d'un écran arrivent l'une après l'autre, de bas en haut.
 *
 * Ce que cela apporte, et qui n'est pas décoratif : sur un écran qui empile huit cartes, une
 * arrivée simultanée ne donne aucun ordre de lecture. Décalées de soixante millisecondes, elles
 * dessinent une direction — on lit du haut vers le bas parce que c'est dans cet ordre qu'elles se
 * sont posées.
 *
 * Le décalage est plafonné : sans cela, la neuvième carte arriverait une demi-seconde après la
 * première, et le rythme deviendrait de l'attente.
 *
 * Rien ne se voit au retour sur un écran, seulement au premier affichage — une cascade rejouée
 * serait insupportable au dixième passage. L'effet, lui, est bien relancé : un onglet quitté garde
 * son état mais perd ses effets. Il anime alors de 1 vers 1, parce que `avancement` a survécu.
 * Remettre cette valeur à zéro au nettoyage ferait donc rejouer l'animation à chaque visite.
 *
 * L'animation est écrite à la main plutôt qu'avec `entering` de Reanimated, et ce n'est pas un
 * choix de style. Sur le web, `entering` sort l'élément du flux le temps de l'animation : les
 * blocs suivants remontent et se superposent au titre. Ici on n'anime que l'opacité et une
 * translation, deux propriétés qui ne touchent jamais à la mise en page.
 */
export default function Apparition({
  children,
  depuis = 0,
}: {
  children: ReactNode;
  /** rang du premier enfant dans la cascade, quand l'écran a déjà animé des éléments au-dessus */
  depuis?: number;
}) {
  const reduite = useMotionReduite();
  const enfants = Children.toArray(children);

  return (
    <>
      {enfants.map((enfant, i) => (
        // L'ordre est fixe et les cartes n'ont pas d'identité propre : l'index fait une clé stable.
        // biome-ignore lint/suspicious/noArrayIndexKey: liste statique, jamais réordonnée
        <Bloc key={i} delai={delaiCascade(i + depuis)} immobile={reduite}>
          {enfant}
        </Bloc>
      ))}
    </>
  );
}

/**
 * `immobile` : le réglage « moins de mouvement ». L'état final est posé directement, sans délai
 * ni durée — aucune de ces animations ne porte d'information que l'immobilité ferait perdre.
 *
 * L'enveloppe reste la même dans les deux cas, et ce n'est pas par économie. Elle était omise
 * quand le mouvement est réduit ; or le site est pré-rendu sans ce réglage, que seul le navigateur
 * connaît. L'arbre livré avait donc une enveloppe par carte, celui du navigateur aucune, et React
 * abandonnait l'hydratation de toute la page pour la refaire — chez les personnes, précisément,
 * qui avaient demandé moins de mouvement.
 */
function Bloc({
  delai,
  immobile,
  children,
}: {
  delai: number;
  immobile: boolean;
  children: ReactNode;
}) {
  const avancement = useSharedValue(0);

  useEffect(() => {
    avancement.value = immobile ? 1 : withDelay(delai, withTiming(1, { duration: MOTION.normal }));
  }, [avancement, delai, immobile]);

  const style = useAnimatedStyle(() => ({
    opacity: avancement.value,
    // Une translation courte : au-delà d'une quinzaine de points, le mouvement se remarque plus que
    // le contenu qu'il amène.
    transform: [{ translateY: (1 - avancement.value) * 12 }],
  }));

  return <Animated.View style={style}>{children}</Animated.View>;
}
