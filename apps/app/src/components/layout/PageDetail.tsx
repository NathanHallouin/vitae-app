import { PROFIL_NON_ENREGISTRE } from '@vitae/core/constants';
import { JOUR } from '@vitae/core/jour';
import { ROUTE_JOUR } from '@vitae/core/nav';
import { Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import ProfileBar from '@/components/layout/ProfileBar';
import EncartCours from '@/components/screens/EncartCours';
import SuiteEcran from '@/components/screens/SuiteEcran';
import Apparition from '@/components/ui/Apparition';
import Icon from '@/components/ui/Icon';
import Page from '@/components/ui/Page';
import Titre from '@/components/ui/Titre';
import { versRoute } from '@/lib/route';
import { useProfile } from '@/state/ProfileProvider';
import { usePalette } from '@/theme/palette';

/**
 * Le cadre d'une page de détail : retour, titre, contenu, puis la suite.
 *
 * Les quatre pages — Manger, Bouger, Mon poids, D'où viennent mes chiffres — s'ouvrent depuis
 * « Aujourd'hui » et ont toutes la même charpente, de haut en bas :
 *
 * 1. le retour vers « Aujourd'hui », à la place où un pouce le cherche ;
 * 2. le titre, qui est l'unique niveau 1 de la page, et une phrase qui dit de quoi elle parle ;
 * 3. sur quoi les chiffres sont calculés, et l'avertissement si le profil n'a pas pu s'enregistrer ;
 * 4. le contenu de la page ;
 * 5. l'encart pédagogique — un seul, voir `EncartCours` ;
 * 6. la page suivante du parcours ;
 * 7. le rappel que ces chiffres sont une estimation.
 *
 * Tout cela est posé ici et non dans les quatre pages : répété quatre fois, l'ordre finirait par
 * différer d'une page à l'autre, et c'est précisément de l'ordre que vient le sentiment de savoir
 * où l'on est.
 *
 * La page ne bloque pas en l'absence de profil : c'est le contenu qui propose la saisie quand il
 * n'a pas de chiffres à montrer, et le site livre ainsi une page entière à un moteur de recherche.
 *
 * Les blocs arrivent en cascade au premier montage. Les écrans restant montés, cela ne rejoue pas
 * à chaque retour.
 */
export default function PageDetail({
  titre,
  lead,
  children,
}: {
  titre: string;
  lead: string;
  children: ReactNode;
}) {
  const { nonEnregistre } = useProfile();
  const palette = usePalette();

  return (
    <Page
      // Le clavier se referme dès qu'on touche ailleurs : sans cela, il masque la moitié des
      // chiffres sur la page du poids.
      keyboardShouldPersistTaps="handled"
    >
      <Link href={versRoute(ROUTE_JOUR)} asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Retour à ${JOUR.titre}`}
          // 44 points de haut : le retour est en haut de l'écran, mais il reste tactile.
          className="mb-2 min-h-[44px] flex-row items-center gap-2 self-start rounded-full bg-surface py-2 pr-4 pl-3 active:opacity-70"
        >
          {/* La flèche du jeu d'icônes pointe à droite ; retournée plutôt que redessinée, pour
              que les deux sens gardent exactement le même tracé. */}
          <View style={{ transform: [{ rotate: '180deg' }] }}>
            <Icon name="flecheDroite" size={16} color={palette.text} />
          </View>
          <Text className="font-sans-medium text-small text-ink">{JOUR.titre}</Text>
        </Pressable>
      </Link>

      <Titre niveau={1} className="mt-2 font-display text-h1 leading-[38px] text-ink">
        {titre}
      </Titre>
      <Text className="mt-2 mb-5 font-sans text-body leading-[24px] text-muted">{lead}</Text>

      <ProfileBar />
      {nonEnregistre ? (
        <View
          accessibilityLiveRegion="polite"
          className="mb-4 rounded-control bg-warn-bg px-4 py-3"
        >
          <Text className="font-sans text-small leading-[20px] text-warn-ink">
            {PROFIL_NON_ENREGISTRE}
          </Text>
        </View>
      ) : null}

      <Apparition>{children}</Apparition>
      <EncartCours />
      <SuiteEcran />

      <Text className="mt-8 font-sans text-caption leading-[19px] text-faint">
        Ces chiffres sont une estimation, pas un avis médical. La dépense réelle varie d’environ 10
        % d’une personne à l’autre. En cas de doute, parlez-en à un médecin ou à un diététicien.
      </Text>
    </Page>
  );
}
