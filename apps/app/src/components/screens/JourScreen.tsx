import { buildProjection } from '@vitae/core/calc';
import { ETAT_VIDE, PROFIL_NON_ENREGISTRE } from '@vitae/core/constants';
import { STALE_WEIGHT_DAYS, todayISO } from '@vitae/core/date';
import type { IconName } from '@vitae/core/icons';
import { dateDuJour, JOUR, resumeDuJour, salutation } from '@vitae/core/jour';
import { appelDuJour } from '@vitae/core/nav';
import { lireDerniereOuverture, marquerOuverture } from '@vitae/core/storage';
import { joursEntre } from '@vitae/core/suivi';
import { Link } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import ProfileBar from '@/components/layout/ProfileBar';
import EncartCours from '@/components/screens/EncartCours';
import Apparition from '@/components/ui/Apparition';
import Bloc from '@/components/ui/Bloc';
import Icon from '@/components/ui/Icon';
import Page from '@/components/ui/Page';
import { Button, cx } from '@/components/ui/primitives';
import Titre from '@/components/ui/Titre';
import { useNavEnHaut } from '@/lib/largeur';
import { versRoute } from '@/lib/route';
import { useProfile } from '@/state/ProfileProvider';
import { usePalette } from '@/theme/palette';

/**
 * L'horodatage de la dernière ouverture, lu une fois par lancement.
 *
 * `undefined` tant qu'il n'a pas été lu, `null` s'il n'y en avait aucun. Gardé hors du composant :
 * l'écran reste monté mais ses effets se rejouent à chaque retour, et relire le stockage à ce
 * moment-là renverrait l'horodatage que ce même lancement vient d'écrire — « modifié depuis la
 * dernière ouverture » deviendrait faux dès la deuxième visite de l'écran.
 */
let ouverturePrecedente: string | null | undefined;

/**
 * « Aujourd'hui » : l'écran sur lequel l'application s'ouvre.
 *
 * Il répond à une question — combien manger aujourd'hui — puis ouvre les trois pages qu'on
 * consulte et celle qui explique. Tout ce qu'il montre est calculé ailleurs : il choisit et il
 * résume, voir `resumeDuJour` dans le métier.
 *
 * **Un seul élément appelle à l'action, et pas toujours.** La carte « Mon poids » quand la
 * dernière pesée date de plus d'une semaine ; sinon la mention « Vos chiffres ont changé » sur le
 * repère quand le profil vient d'être modifié ; sinon rien. C'est `appelDuJour` qui tranche.
 *
 * **La date et la salutation n'arrivent qu'après le montage.** Le site pré-rend cette page à
 * l'export : y écrire l'heure figerait dans le fichier livré le jour où il a été construit, et
 * React signalerait l'écart à l'hydratation. Le titre de repli occupe la même ligne, donc rien ne
 * bouge quand la salutation le remplace.
 */
export default function JourScreen() {
  const { status, metrics, profile, suivi, targetKey, nonEnregistre } = useProfile();
  const haut = useNavEnHaut();
  const maintenant = useMaintenant();
  const profilModifie = useProfilModifie(status === 'ready', profile?.updatedAt ?? null);

  const entete = (
    // À l'encre principale, date comprise : c'est la seule qui reste lisible si une ligne longue
    // atteint le soleil.
    <View className="mb-6 pr-[72px]">
      <Text className="min-h-[20px] font-sans-medium text-small text-ink">
        {maintenant ? dateDuJour(maintenant) : ''}
      </Text>
      <Titre niveau={1} className="mt-1 font-display text-h1 leading-[40px] text-ink">
        {maintenant ? salutation(maintenant.getHours()) : JOUR.titre}
      </Titre>
    </View>
  );

  if (!metrics || !profile) {
    return (
      <Page soleil>
        {entete}
        <Bloc surtitre={JOUR.surtitreRepere} valeur={ETAT_VIDE.valeur} anime={false}>
          {JOUR.vide.texte}
        </Bloc>
        <Button variant="contained" size="large" className="mt-4 w-full" href="/profil">
          {ETAT_VIDE.action}
        </Button>
        <Text className="mt-3 text-center font-sans text-small text-muted2">{ETAT_VIDE.duree}</Text>
        <EncartCours />
      </Page>
    );
  }

  const projection = buildProjection(metrics, profile.goal, targetKey);
  const resume = resumeDuJour({
    metrics,
    sessions: profile.sessions,
    dernier: suivi.dernier,
    cible: projection.selected.w,
  });

  const depuis = suivi.dernier ? joursEntre(suivi.dernier.date, todayISO()) : null;
  const appel = appelDuJour({
    peseePerimee: depuis === null || depuis >= STALE_WEIGHT_DAYS,
    profilModifie,
  });

  return (
    <Page soleil>
      {entete}

      <View className={haut ? 'flex-row items-start gap-6' : ''}>
        <View className={haut ? 'w-[400px] flex-none' : ''}>
          <Bloc
            surtitre={JOUR.surtitreRepere}
            marque={appel === 'recalcule' ? JOUR.recalcule : null}
            valeur={resume.repere.valeur}
            unite={JOUR.unite}
          >
            {resume.repere.fourchette}
            {resume.repere.releve ? ` ${resume.repere.releve}` : ''}
          </Bloc>
          <View className="mt-3">
            <ProfileBar />
          </View>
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
        </View>

        <View className="min-w-0 flex-1 gap-3">
          <Apparition depuis={1}>
            <Pilule
              href="/alimentation"
              ton="soleil"
              icone="assiette"
              titre={JOUR.cartes.manger.titre}
              valeur={resume.manger.valeur}
              legende={resume.manger.legende}
            />
            <Pilule
              href="/bouger"
              ton="tomate"
              icone="course"
              titre={JOUR.cartes.bouger.titre}
              valeur={resume.bouger.valeur}
              legende={resume.bouger.legende}
            />
            <Pilule
              href="/poids"
              ton="sauge"
              icone="balance"
              titre={JOUR.cartes.poids.titre}
              valeur={resume.poids.valeur}
              legende={resume.poids.legende}
              appel={appel === 'peser' ? JOUR.appelPesee : null}
            />
            <Origine />
          </Apparition>
        </View>
      </View>

      <EncartCours />

      <Text className="mt-8 font-sans text-caption leading-[19px] text-faint">
        Ces chiffres sont une estimation, pas un avis médical. La dépense réelle varie d’environ 10
        % d’une personne à l’autre. En cas de doute, parlez-en à un médecin ou à un diététicien.
      </Text>
    </Page>
  );
}

/**
 * Les trois couleurs de carte, chacune avec l'encre qui se lit dessus.
 *
 * Les couples viennent de la palette et le test de contraste les tient. Le fond de la pastille de
 * l'icône et celui de l'appel sont l'encre elle-même : une quatrième couleur par carte ferait de
 * l'écran un nuancier.
 */
const TONS = {
  soleil: { fond: 'bg-soleil', encre: 'text-sur-soleil', plein: 'bg-sur-soleil' },
  tomate: { fond: 'bg-tomate', encre: 'text-sur-tomate', plein: 'bg-sur-tomate' },
  sauge: { fond: 'bg-sauge', encre: 'text-sur-sauge', plein: 'bg-sur-sauge' },
} as const;

/**
 * Une carte d'« Aujourd'hui » : ce qu'il y a derrière, résumé par un chiffre.
 *
 * Toute la carte est le lien. Une flèche seule à toucher, sur un téléphone, ferait d'une surface
 * de trois cents points une cible de vingt.
 *
 * La couleur distingue les trois cartes mais ne dit rien à elle seule : chacune porte son titre et
 * son icône, et l'appel éventuel est écrit en toutes lettres.
 */
function Pilule({
  href,
  ton,
  icone,
  titre,
  valeur,
  legende,
  appel = null,
}: {
  href: string;
  ton: keyof typeof TONS;
  icone: IconName;
  titre: string;
  valeur: string;
  legende: string;
  /** un geste à faire maintenant, écrit sur la carte ; `null` dans le cas ordinaire */
  appel?: string | null;
}) {
  const palette = usePalette();
  const t = TONS[ton];
  // Les deux couleurs en clair, pour les icônes : `react-native-svg` ne lit pas les classes.
  const encre = { soleil: palette.surSoleil, tomate: palette.surTomate, sauge: palette.surSauge };
  const fond = { soleil: palette.soleil, tomate: palette.tomate, sauge: palette.sauge };

  return (
    <Link href={versRoute(href)} asChild>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${titre} : ${valeur} ${legende}${appel ? `. ${appel}` : ''}`}
        className={cx('rounded-card px-5 py-5 active:opacity-85', t.fond)}
      >
        <View className="flex-row items-center gap-3">
          <View
            className={cx('size-9 flex-none items-center justify-center rounded-full', t.plein)}
          >
            <Icon name={icone} size={19} color={fond[ton]} />
          </View>
          <Text className={cx('min-w-0 flex-1 font-sans-bold text-stat3', t.encre)}>{titre}</Text>
          <Icon name="flecheDroite" size={20} color={encre[ton]} />
        </View>

        <Text
          style={{ fontVariant: ['tabular-nums'], letterSpacing: -0.5 }}
          className={cx('mt-4 font-display text-stat leading-[38px]', t.encre)}
        >
          {valeur}
        </Text>
        <Text className={cx('mt-1 font-sans text-base leading-[21px]', t.encre)}>{legende}</Text>

        {appel ? (
          <View className={cx('mt-4 self-start rounded-full px-4 py-2', t.plein)}>
            <Text className="font-sans-medium text-small" style={{ color: fond[ton] }}>
              {appel}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </Link>
  );
}

/**
 * La quatrième page, en retrait des trois autres.
 *
 * « D'où viennent ces chiffres » ne se consulte pas tous les jours : on y va une fois pour
 * comprendre, puis quand un chiffre surprend. Une ligne sur fond neutre, donc, et non une
 * quatrième carte de couleur — trois couleurs disent trois gestes du quotidien, une quatrième
 * dirait qu'ils sont quatre.
 */
function Origine() {
  const palette = usePalette();

  return (
    <Link href="/metabolisme" asChild>
      <Pressable
        accessibilityRole="link"
        className="flex-row items-center gap-4 rounded-card bg-surface px-5 py-4 active:opacity-80"
      >
        <View className="size-9 flex-none items-center justify-center rounded-full bg-surface2">
          <Icon name="flamme" size={19} color={palette.text} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="font-sans-bold text-option text-ink">{JOUR.origine.titre}</Text>
          <Text className="mt-[2px] font-sans text-small leading-[19px] text-muted">
            {JOUR.origine.texte}
          </Text>
        </View>
        <Icon name="flecheDroite" size={18} color={palette.muted2} />
      </Pressable>
    </Link>
  );
}

/** L'heure du premier affichage dans le navigateur ou sur l'appareil ; `null` au pré-rendu. */
function useMaintenant(): Date | null {
  const [maintenant, setMaintenant] = useState<Date | null>(null);

  useEffect(() => {
    setMaintenant(new Date());
  }, []);

  return maintenant;
}

/**
 * Vrai quand le profil a été modifié depuis le lancement précédent, ou pendant celui-ci.
 *
 * Faux à la toute première ouverture : il n'y a pas de chiffres d'avant auxquels comparer, et
 * annoncer qu'ils « ont changé » à qui vient de les découvrir serait un contresens.
 */
function useProfilModifie(pret: boolean, modifieLe: string | null): boolean {
  const [reference, setReference] = useState<string | null | undefined>(ouverturePrecedente);

  useEffect(() => {
    if (!pret || ouverturePrecedente !== undefined) return;
    // L'horodatage est posé après la lecture, jamais avant : l'écrire d'abord ferait de chaque
    // lancement sa propre référence.
    ouverturePrecedente = lireDerniereOuverture();
    marquerOuverture();
    setReference(ouverturePrecedente);
  }, [pret]);

  return typeof reference === 'string' && modifieLe !== null && modifieLe > reference;
}
