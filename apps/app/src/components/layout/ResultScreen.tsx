import { PROFIL_NON_ENREGISTRE } from '@vitae/core/constants';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import ProfileBar from '@/components/layout/ProfileBar';
import EncartCours from '@/components/screens/EncartCours';
import Apparition from '@/components/ui/Apparition';
import Page from '@/components/ui/Page';
import { useProfile } from '@/state/ProfileProvider';

/**
 * Le cadre commun des écrans de résultats : rappel du profil, contenu, avertissement.
 *
 * L'équivalent de `apps/web/src/app/(resultats)/layout.tsx`. Comme sur le site, l'écran ne bloque
 * pas en l'absence de profil : les explications valent d'être lues sans avoir rien calculé, et ce
 * sont les composants internes qui proposent la saisie quand ils n'ont pas de chiffres à montrer.
 *
 * Le défilement ne conserve pas sa position d'un onglet à l'autre par accident : les écrans
 * restant montés, `ScrollView` garde son décalage. Revenir sur un onglet le retrouve exactement où
 * on l'avait laissé, ce qui est le comportement attendu d'une application native.
 *
 * Les blocs arrivent en cascade au premier montage — l'intro, les chiffres, les explications. Les
 * écrans restant montés, cela ne rejoue pas à chaque aller-retour entre onglets.
 *
 * L'encart du cours est posé ici et non dans les quatre écrans : la règle « un seul par écran » ne
 * tient que s'il n'y a qu'un seul endroit qui en pose un. Répété quatre fois, il finirait par ne
 * plus dire la même chose sur les quatre, et rien ne le signalerait.
 */
export default function ResultScreen({ children }: { children: ReactNode }) {
  const { nonEnregistre } = useProfile();

  return (
    <Page
      // Le clavier se referme dès qu'on touche ailleurs : sans cela, il masque la moitié des
      // chiffres sur l'écran du poids cible.
      keyboardShouldPersistTaps="handled"
    >
      <ProfileBar />
      {nonEnregistre ? (
        <View
          accessibilityLiveRegion="polite"
          className="mb-6 rounded-control bg-warn-bg px-[14px] py-3"
        >
          <Text className="font-sans text-small leading-[20px] text-warn-ink">
            {PROFIL_NON_ENREGISTRE}
          </Text>
        </View>
      ) : null}
      <Apparition>{children}</Apparition>
      <EncartCours />
      <View className="mt-8">
        <Text className="font-sans text-caption leading-[19px] text-faint">
          Ces chiffres sont une estimation, pas un avis médical. La dépense réelle varie d’environ
          10 % d’une personne à l’autre. En cas de doute, parlez-en à un médecin ou à un
          diététicien.
        </Text>
      </View>
    </Page>
  );
}
