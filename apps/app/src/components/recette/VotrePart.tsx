import { type Part, phrasesPart, repasPossibles, TEXTES_PART } from '@vitae/core/menu';
import { type CleRepas, REPAS, type Slot } from '@vitae/core/recipes';
import { Text, View } from 'react-native';
import OptionButton from '@/components/ui/OptionButton';
import { Button, Card, cx } from '@/components/ui/primitives';
import TitreCarte from '@/components/ui/TitreCarte';
import { useGroupeRadio } from '@/components/ui/useGroupeRadio';

/**
 * Ce que cette recette représente pour celui qui la lit : combien de portions, pour quel repas.
 *
 * La fiche donnait des valeurs « par portion » et s'arrêtait là, alors que l'application connaît le
 * budget de chaque repas : il fallait revenir sur « Manger » pour lire « comptez une portion et
 * demie », puis s'en souvenir une fois la recette ouverte. La carte fait ce trajet à la place du
 * lecteur.
 *
 * Sans profil elle invite, et c'est ce que contient le fichier livré : une page de recette trouvée
 * par un moteur de recherche y gagne un chemin vers le questionnaire. Avec profil elle n'apparaît
 * qu'après l'hydratation, comme tout ce qui est personnel — le premier rendu du navigateur doit
 * être celui du fichier.
 *
 * Une `Card` et non un `Bloc` : la fiche n'a pas un chiffre unique à donner, elle a une recette.
 */
export default function VotrePart({
  moment,
  part,
  onRepas,
}: {
  moment: Slot;
  /** `null` tant qu'aucun profil n'est enregistré */
  part: Part | null;
  onRepas: (repas: CleRepas) => void;
}) {
  const possibles = repasPossibles(moment);
  const naviguer = useGroupeRadio(possibles, part?.repas ?? possibles[0], onRepas);

  if (!part) {
    return (
      <Card className="mb-3 items-start gap-3 px-5 py-5">
        <TitreCarte>{TEXTES_PART.titre}</TitreCarte>
        <Text className="font-sans text-base leading-[22px] text-muted">
          {TEXTES_PART.invitation}
        </Text>
        <Button variant="outlined" href="/profil">
          {TEXTES_PART.action}
        </Button>
      </Card>
    );
  }

  const phrases = phrasesPart(part);

  return (
    <Card className="mb-3 px-5 py-5">
      <TitreCarte className="mb-2">{TEXTES_PART.titre}</TitreCarte>
      <Text className="text-option font-sans-medium text-ink">{phrases.repas}</Text>
      <Text
        style={{ fontVariant: ['tabular-nums'] }}
        className="font-sans mt-[2px] text-base leading-[22px] text-muted"
      >
        {phrases.apport}
      </Text>
      {phrases.manque ? (
        <Text className="font-sans mt-2 text-small leading-[20px] text-muted">
          {phrases.manque}
        </Text>
      ) : null}

      {/* Un plat se mange à midi ou le soir, et les deux budgets diffèrent : on laisse choisir.
          Une recette du matin n'a qu'un repas possible, donc rien à choisir. */}
      {possibles.length > 1 ? (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Pour quel repas"
          className="mt-4 flex-row flex-wrap gap-2"
        >
          {possibles.map((cle) => {
            const choisi = cle === part.repas;
            return (
              <OptionButton
                key={cle}
                selected={choisi}
                onPress={() => onRepas(cle)}
                onNavigate={naviguer}
                className="rounded-full px-[14px] py-[6px]"
              >
                <Text
                  className={cx(
                    'text-small font-sans-medium',
                    choisi ? 'text-primary-ink' : 'text-muted',
                  )}
                >
                  {REPAS.find((r) => r.cle === cle)?.nom}
                </Text>
              </OptionButton>
            );
          })}
        </View>
      ) : null}
    </Card>
  );
}
