import { buildPlan } from '@vitae/core/calc';
import { ETAT_VIDE } from '@vitae/core/constants';
import { kcal } from '@vitae/core/format';
import { buildNeat, movementSplit } from '@vitae/core/neat';
import { buildWeek } from '@vitae/core/training';
import { Text, View } from 'react-native';
import ColonnesResultat from '@/components/layout/ColonnesResultat';
import Bloc from '@/components/ui/Bloc';
import CalculPrompt from '@/components/ui/CalculPrompt';
import { Ligne, Lignes } from '@/components/ui/Ligne';
import Overline from '@/components/ui/Overline';
import { TileRow } from '@/components/ui/Page';
import { Card, SplitBar } from '@/components/ui/primitives';
import SectionHeading from '@/components/ui/SectionHeading';
import StatTile from '@/components/ui/StatTile';
import TitreCarte from '@/components/ui/TitreCarte';
import { useProfile } from '@/state/ProfileProvider';
import NeatCard from './NeatCard';
import RappelsLien from './RappelsLien';
import WeekPlanCard from './WeekPlanCard';

/**
 * La page « Bouger » distingue deux choses qu'on additionne d'ordinaire à tort : le mouvement du
 * quotidien (NEAT), qui se répète tous les jours et ne se récupère pas, et les séances, qui sont
 * un stimulus à doser selon la personne. Elles ne se règlent pas de la même façon et ne servent
 * pas au même objectif.
 *
 * Elles se suivent, **l'une sous l'autre, chacune sous son intertitre**. Deux sous-onglets les
 * séparaient ; ils rangeaient bien, mais ils ajoutaient un troisième niveau de navigation à une
 * application qui en avait déjà deux de trop, et la moitié de la page devenait invisible tant
 * qu'on n'avait pas deviné qu'elle existait. Ce qui tient la longueur, désormais, c'est le repli :
 * les gestes du quotidien sont à découvert, la première séance est ouverte, et les suivantes se
 * déplient à la demande derrière un résumé qui suffit à choisir.
 *
 * La carte du haut parle des deux leviers à la fois, et c'est elle qui justifie qu'ils soient
 * séparés : le partage du mouvement, puis ce que le mouvement prend en charge de l'écart avec
 * l'assiette. C'étaient deux cartes ; elles répondent à la même question — « d'où vient mon
 * mouvement et à quoi sert-il » — et se lisent mieux d'une traite.
 */
export default function BougerScreen() {
  const { metrics, profile } = useProfile();
  if (!metrics || !profile) return <CalculPrompt quoi={ETAT_VIDE.quoi.bouger} />;

  const plan = buildPlan(metrics, profile.daily, profile.sessions, profile.goal);
  const neat = buildNeat(metrics, profile.daily, profile.goal);
  const week = buildWeek(metrics, profile.daily, profile.sessions, profile.goal);
  const split = movementSplit(metrics, profile.daily, profile.sessions);

  return (
    <ColonnesResultat
      reponse={
        <Bloc
          surtitre="Le mouvement"
          valeur={metrics.tdee - metrics.bmr}
          unite="kcal par jour"
          // La place du quotidien dans le mouvement total, séances lissées sur la semaine. C'est la
          // proportion que toute la page sert à défendre : elle se lit avant les deux parties.
          jauge={{
            part: split.neatPct / 100,
            legende: 'Part du quotidien, séances lissées mises à part',
          }}
        >
          Ce que vous dépensez chaque jour en plus de votre métabolisme de base : vos journées
          d’abord, vos séances ensuite.
        </Bloc>
      }
    >
      <Card className="px-5 py-5">
        <TitreCarte className="mb-[6px]">D’où vient le mouvement, chez vous</TitreCarte>
        <Text className="mb-[14px] font-sans text-base leading-[21px] text-muted">
          Sur les {kcal(metrics.tdee - metrics.bmr)} kcal que vous dépensez chaque jour en plus de
          votre métabolisme de base, voici ce qui revient à vos journées et ce qui revient à vos
          séances, une fois celles-ci lissées sur la semaine. C’est le partage que les deux parties
          de cette page reprennent, l’une après l’autre.
        </Text>
        <SplitBar pct={split.neatPct} />
        <TileRow>
          <StatTile
            label={`Le quotidien · ${split.neatPct} %`}
            value={`${kcal(split.neat)} kcal`}
            note="tous les jours, sans récupération"
            accent
          />
          <StatTile
            label={`Les séances · ${split.sessionsPct} %`}
            value={`${kcal(split.sessions)} kcal`}
            note="lissées sur les sept jours"
          />
        </TileRow>

        {/* La répartition de l'écart en lignes, et non en barre et en tuiles comme le partage
            au-dessus : les deux ne parlent pas de la même chose — l'un partage un mouvement,
            l'autre partage un écart entre l'assiette et le mouvement — et deux fois le même dessin
            les ferait lire comme une redite. */}
        <View className="mt-5 border-divider border-t pt-4">
          <TitreCarte niveau={3} className="mb-[6px] text-option leading-[22px]">
            {plan.title}
          </TitreCarte>
          <Text
            className={`font-sans text-base leading-[21px] text-muted ${plan.hasSplit ? 'mb-3' : ''}`}
          >
            {plan.note}
          </Text>
          {plan.hasSplit ? (
            <>
              <Overline className="mb-1">{plan.splitLabel}</Overline>
              <Lignes>
                <Ligne
                  label={plan.moveLabel}
                  valeur={kcal(plan.moveKcal)}
                  suffixe={`kcal · ${plan.movePct} %`}
                />
                <Ligne
                  label={plan.foodLabel}
                  valeur={kcal(plan.foodKcal)}
                  suffixe={`kcal · ${plan.foodPct} %`}
                />
              </Lignes>
            </>
          ) : null}
        </View>
      </Card>

      <SectionHeading
        icon="marche"
        kicker="Premier levier · tous les jours"
        title="Le mouvement du quotidien"
        lead="Marcher, monter, porter, rester debout. Ce n’est pas du sport : c’est ce que fait votre corps entre les séances, et c’est ce qui creuse le plus grand écart entre deux personnes du même gabarit."
      />
      <NeatCard neat={neat} />
      {/* Juste après le catalogue de gestes, dont l'un est « se lever quelques minutes par
          heure » : le rappel est la suite de cette phrase. Le réglage lui-même vit dans les
          réglages, où l'on vient chercher ce genre de chose ; ce qui reste ici est le chemin, pas
          l'interrupteur. */}
      <RappelsLien />

      <SectionHeading
        icon="haltere"
        kicker="Second levier · deux à quatre fois par semaine"
        title="Vos séances"
        lead={`Un stimulus, pas un moyen de brûler des calories. Le programme ci-dessous est calculé pour ${metrics.age} ans, ${Math.round(metrics.poids)} kg et votre objectif : volume, repos et variantes en découlent.`}
      />
      <WeekPlanCard week={week} />
    </ColonnesResultat>
  );
}
