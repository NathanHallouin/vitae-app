import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import Chiffre from './Chiffre';

/**
 * Le bloc de réponse : la surface qui porte le chiffre d'un écran.
 *
 * Un aplat plein, vert forêt en clair et jaune soleil en sombre, avec le plus grand chiffre de
 * l'application dedans. Il remplace le cadran — un arc gradué autour du nombre — et garde ce que
 * l'arc apportait : quand la réponse est la part d'un tout, une jauge le montre et une phrase le
 * dit en toutes lettres, pourcentage compris. Rien de ce que le cadran affichait n'a disparu ; il
 * tient seulement en moins de place, et se lit à bout de bras.
 *
 * Un par écran, jamais deux. Sur un écran qui empile des cartes, c'est lui qui dit laquelle est la
 * réponse et lesquelles sont le détail.
 *
 * `part` est facultatif, et c'est ce qui a changé de fond : le cadran exigeait une part, si bien
 * qu'un écran dont la réponse n'est la part de rien ne pouvait pas avoir la même tête que les
 * autres. Ici la jauge n'apparaît que si elle mesure quelque chose — et `legende` devient alors
 * obligatoire, parce qu'une jauge sans légende est un ornement.
 *
 * Toutes les encres du bloc viennent de la palette (`surBloc`, `surBlocDoux`) et le test de
 * contraste de `tokens.test.ts` les tient dans les deux thèmes.
 */
export default function Bloc({
  surtitre,
  marque,
  valeur,
  unite,
  jauge,
  children,
  anime = true,
}: {
  surtitre: string;
  /** une mention courte à droite du surtitre, quand le chiffre vient de changer */
  marque?: string | null;
  valeur: number | string;
  unite?: string;
  /** la part que le chiffre représente, entre 0 et 1, et ce qu'elle mesure */
  jauge?: { part: number; legende: string };
  /** la phrase qui dit ce que le chiffre signifie */
  children?: ReactNode;
  anime?: boolean;
}) {
  const pourcent = jauge ? Math.round(Math.max(0, jauge.part) * 100) : 0;

  return (
    <View className="rounded-bloc bg-bloc px-6 pt-6 pb-6">
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        <Text className="font-sans-medium text-caption uppercase tracking-[1.4px] text-sur-bloc-doux">
          {surtitre}
        </Text>
        {marque ? (
          <View className="rounded-full bg-sur-bloc-doux px-[10px] py-[3px]">
            <Text className="font-sans-medium text-micro text-bloc">{marque}</Text>
          </View>
        ) : null}
      </View>

      <Chiffre
        valeur={valeur}
        unite={unite}
        taille="hero"
        ton="bloc"
        anime={anime}
        className="mt-2"
      />

      {jauge ? (
        <View className="mt-4">
          {/* La piste est l'encre du bloc à faible opacité plutôt qu'un jeton de plus : elle doit
              rester une nuance du fond, quel que soit le thème. Décorative — la phrase qui suit
              donne le pourcentage en clair. */}
          <View aria-hidden className="h-[10px] overflow-hidden rounded-full">
            <View className="absolute inset-0 bg-sur-bloc opacity-20" />
            <View
              className="h-full rounded-full bg-sur-bloc-doux"
              // Borné à 100 : une prise de masse dépasse sa dépense, la jauge se remplit et la
              // légende donne le pourcentage exact.
              style={{ width: `${Math.min(100, pourcent)}%` }}
            />
          </View>
          {/* Espace insécable avant le signe : la typographie française le demande, et sans lui
              le pourcentage se retrouve seul à la ligne. U+00A0 et non l'espace fine U+202F, que
              les polices du projet ne dessinent pas — le même arbitrage que `kcal()`. */}
          <Text className="mt-2 font-sans text-small leading-[20px] text-sur-bloc">
            {jauge.legende} : <Text className="font-sans-bold">{pourcent} %</Text>
          </Text>
        </View>
      ) : null}

      {children ? (
        <Text className="mt-3 font-sans text-body leading-[23px] text-sur-bloc">{children}</Text>
      ) : null}
    </View>
  );
}
