import { BENEFITS } from '@vitae/core/constants';
import { ROUTE_COURS, TOTAL_NOTIONS } from '@vitae/core/cours';
import { kcal } from '@vitae/core/format';
import { ROUTE_JOUR } from '@vitae/core/nav';
import { SITE_URL } from '@vitae/core/site';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { Marque } from '@/components/layout/AppHeader';
import Seo from '@/components/layout/Seo';
import type { SeoProps } from '@/components/layout/SeoProps';
import Icon from '@/components/ui/Icon';
import Page, { useColumns } from '@/components/ui/Page';
import { Button, cx } from '@/components/ui/primitives';
import Titre from '@/components/ui/Titre';
import TitreCarte from '@/components/ui/TitreCarte';
import { REDIRIGE_AU_DEMARRAGE } from '@/lib/demarrage';
import { useNavEnHaut } from '@/lib/largeur';
import { metadonnees } from '@/lib/metadonnees';
import { versRoute } from '@/lib/route';
import { useProfile } from '@/state/ProfileProvider';
import { usePalette } from '@/theme/palette';

const SEO: SeoProps = {
  title: 'Métabolisme de base : combien de calories votre corps dépense',
  description:
    'Calculez ce que votre corps dépense au repos et dans la journée, votre IMC, et combien manger selon votre objectif. Expliqué simplement, sans compte à créer.',
  canonical: SITE_URL,
};

/** Lu par l'export statique ; voir `lib/metadonnees.ts`. */
export function generateMetadata() {
  return metadonnees(SEO);
}

/**
 * Ne se déclenche qu'une fois par lancement.
 *
 * Sans ce drapeau, revenir ici ramènerait aussitôt à « Aujourd'hui » : l'accueil deviendrait
 * inatteignable.
 */
let redirectionFaite = false;

/**
 * Les quatre tuiles de « Ce que vous obtenez » : trois couleurs de l'identité et une neutre, dans
 * l'ordre des bénéfices. Chaque fond va avec l'encre que le test de contraste lui associe.
 */
const TUILES = [
  { fond: 'bg-soleil', encre: 'text-sur-soleil', cle: 'surSoleil' },
  { fond: 'bg-tomate', encre: 'text-sur-tomate', cle: 'surTomate' },
  { fond: 'bg-sauge', encre: 'text-sur-sauge', cle: 'surSauge' },
  { fond: 'bg-surface', encre: 'text-ink', cle: 'text' },
] as const;

/**
 * L'accueil, et la racine du site.
 *
 * Deux rôles dans un seul écran, et c'est voulu. Sur le web, `/` est la page la plus importante à
 * référencer : elle doit avoir du contenu, un titre et une description dans le HTML livré. En
 * natif, une page de présentation à chaque ouverture ne sert à personne — l'application saute à
 * « Aujourd'hui », une seule fois, au démarrage, et c'est cet écran-là qui invite à remplir le
 * profil quand il n'y en a pas.
 *
 * Sur un téléphone, la marque est posée ici, en tête de page : il n'y a pas d'en-tête à cette
 * largeur (voir `AppHeader`), et c'est le seul écran où le nom de l'application a besoin d'être
 * dit — on y arrive d'un moteur de recherche.
 */
export default function AccueilScreen() {
  const { status, metrics } = useProfile();
  const router = useRouter();
  const palette = usePalette();
  const haut = useNavEnHaut();
  const colonnes = useColumns(2);

  const known = status === 'ready' && metrics !== null;

  useEffect(() => {
    if (!REDIRIGE_AU_DEMARRAGE || redirectionFaite || status !== 'ready') return;
    redirectionFaite = true;
    // `replace` et non `navigate` : l'accueil ne doit pas rester dans l'historique de retour.
    router.replace(versRoute(ROUTE_JOUR));
  }, [status, router]);

  return (
    <>
      <Seo {...SEO} />
      <Page soleil>
        {haut ? null : (
          <View className="mb-8 flex-row pr-[40px]">
            <Marque />
          </View>
        )}

        <View className={haut ? 'max-w-[720px] pt-10' : 'pt-4'}>
          <Titre niveau={1} className="mb-4 font-display text-display leading-[48px] text-ink">
            Combien votre corps brûle-t-il de calories ?
          </Titre>
          <Text className="mb-2 font-sans text-body leading-[26px] text-muted">
            Même au repos, votre corps consomme de l’énergie pour respirer, faire battre votre cœur
            et vous garder au chaud. Savoir combien, c’est le point de départ pour perdre du gras,
            prendre du muscle ou simplement rester stable.
          </Text>
          <Text className="mb-8 font-sans text-base leading-[22px] text-muted2">
            Quatre questions, une minute. Rien n’est envoyé sur internet : vos réponses restent sur
            cet appareil. Vous pouvez aussi parcourir directement les recettes.
          </Text>

          {known && metrics ? (
            <View className="gap-3">
              <View className="flex-row flex-wrap gap-3">
                <Button variant="contained" size="large" href={ROUTE_JOUR}>
                  Reprendre
                </Button>
                <Button variant="outlined" size="large" href="/profil">
                  Modifier mes infos
                </Button>
              </View>
              <Text className="font-sans text-small text-muted2">
                Dernier calcul : {kcal(metrics.tdee)} kcal dépensées par jour,{' '}
                {kcal(metrics.target)} kcal à manger pour votre objectif.
              </Text>
            </View>
          ) : (
            <View className="flex-row flex-wrap gap-3">
              <Button variant="contained" size="large" href="/profil">
                Commencer
              </Button>
              <Button variant="outlined" size="large" href="/recettes">
                Voir les recettes
              </Button>
            </View>
          )}
        </View>

        <TitreCarte className="mt-12 mb-4 text-h3 leading-[26px]">Ce que vous obtenez</TitreCarte>
        {/* Deux colonnes dès qu'il y a la place. Les marges négatives rattrapent le rembourrage
            des tuiles, pour que la grille s'aligne sur le texte au-dessus. */}
        <View className="flex-row flex-wrap" style={{ margin: -6 }}>
          {BENEFITS.map((b, i) => {
            const tuile = TUILES[i % TUILES.length];
            return (
              <View key={b.n} style={{ width: `${100 / colonnes}%`, padding: 6 }}>
                <View className={cx('h-full flex-row gap-4 rounded-card px-5 py-5', tuile.fond)}>
                  <Icon name={b.icon} size={26} color={palette[tuile.cle]} />
                  <View className="min-w-0 flex-1">
                    <Text className={cx('mb-1 font-sans-bold text-option', tuile.encre)}>
                      {b.title}
                    </Text>
                    <Text className={cx('font-sans text-small leading-[20px]', tuile.encre)}>
                      {b.desc}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        {/* Le troisième chemin sortant de l'accueil, après le profil et les recettes — et le seul
            qui ne demande rien : les seize notions se lisent sans chiffres. C'est aussi, pour un
            moteur de recherche, le lien vers les pages du site dont le contenu est entier. */}
        <View className="mt-6 items-start">
          <Button variant="text" href={ROUTE_COURS}>
            Comprendre en {TOTAL_NOTIONS} notions
          </Button>
        </View>
      </Page>
    </>
  );
}
