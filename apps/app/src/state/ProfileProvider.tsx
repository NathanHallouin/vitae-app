import { nombreSaisi } from '@vitae/core/format';
/**
 * Le profil, point de passage unique vers les données persistées.
 *
 * Le moment de la lecture dépend de la plateforme, et c'est la seule concession de tout le
 * portage. En natif, MMKV lit de façon synchrone : l'état initial contient déjà le profil, et
 * l'application s'ouvre sur les chiffres. Sur le web, les pages sont pré-rendues à la compilation,
 * où `localStorage` n'existe pas ; lire au premier rendu produirait un balisage différent de celui
 * qui a été livré, et React refuserait l'hydratation. La lecture y est donc reportée d'un rendu.
 *
 * `LECTURE_IMMEDIATE` porte cette différence, et elle est décidée par le fichier que Metro choisit
 * selon la plateforme — pas par un test à l'exécution.
 */

import { type CleCible, computeMetrics, type Metrics } from '@vitae/core/calc';
import type { GoalKey } from '@vitae/core/constants';
import type { Article, Coche } from '@vitae/core/courses';
import { ageFrom, isWeightStale, msAvantDemain, todayISO } from '@vitae/core/date';
import {
  ajouterAuxCourses as ajouterPlats,
  basculerFavori as basculer,
  choisirPlat as choisir,
  cocherArticle as cocher,
  type EcritureCourses,
  type EcritureMenu,
  type EcriturePesees,
  type EcritureProfil,
  effacerDonnees,
  enregistrerPesee,
  enregistrerProfil,
  libererPlat as liberer,
  modifierProfil,
  restaurerDonnees,
  retirerDesCourses as retirerPlat,
  supprimerPesee as supprimer,
  viderCourses as vider,
} from '@vitae/core/donnees';
import type { CleRepas, Exclusion } from '@vitae/core/recipes';
import type { Sauvegarde } from '@vitae/core/sauvegarde';
import type { StaleWeight } from '@vitae/core/state';
import {
  type ChoixDuJour,
  type Courses,
  datePoids,
  loadCourses,
  loadFavoris,
  loadLu,
  loadMenu,
  loadProfile,
  loadSuivi,
  marquerLue,
  oublierLue,
  type ProfileInput,
  type StoredProfile,
  setProfileStore,
} from '@vitae/core/storage';
import { construireSuivi, type Pesee, type Suivi } from '@vitae/core/suivi';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState } from 'react-native';
import { LECTURE_IMMEDIATE, nativeProfileStore, surChangementExterne } from '@/lib/store';

// Avant tout rendu : `loadProfile()` dans l'initialisation d'état ci-dessous en dépend.
setProfileStore(nativeProfileStore);

/** `empty` tant qu'aucun profil n'est enregistré ; il n'y a pas d'état intermédiaire. */
type Status = 'empty' | 'ready';

interface Donnees {
  profile: StoredProfile | null;
  /** le stockage a refusé le profil affiché : il disparaîtra avec la session */
  nonEnregistre: boolean;
  pesees: Pesee[];
  /** les notions du cours déjà lues */
  lu: string[];
  /**
   * Le menu, et le jour pour lequel il vaut.
   *
   * Les deux vont ensemble : un plat choisi n'a de sens que pour sa journée, et l'application peut
   * rester ouverte par-dessus minuit. C'est en comparant ce jour à la date du moment que l'on sait
   * qu'il faut repartir d'un menu vide (voir `verifierLeJour`).
   */
  menu: { jour: string; choix: ChoixDuJour };
  /** les slugs des recettes gardées */
  favoris: string[];
  /** la liste de courses : les plats à cuisiner, et ce qui est déjà coché */
  courses: Courses;
  /**
   * Ce que le stockage a refusé d'écrire, et qui ne vaut donc que pour la session.
   *
   * Même rôle que `nonEnregistre` pour le profil : tant qu'un de ces drapeaux est levé, l'état de
   * l'écran prime sur le stockage — on le passe aux écritures suivantes, et une relecture ne
   * l'efface pas. Sans cela, le second plat choisi en navigation privée effacerait le premier.
   */
  session: { menu: boolean; favoris: boolean; courses: boolean };
}

/**
 * L'état d'avant toute lecture — celui du pré-rendu, et du premier rendu du navigateur.
 *
 * Une fonction et non une constante : le jour doit être celui où l'on rend, pas celui où le
 * module a été chargé.
 */
function vide(): Donnees {
  return {
    profile: null,
    nonEnregistre: false,
    pesees: [],
    lu: [],
    menu: { jour: todayISO(), choix: {} },
    favoris: [],
    courses: { plats: [], faits: [] },
    session: { menu: false, favoris: false, courses: false },
  };
}

/** Tout ce qui est persisté, lu d'un bloc pour n'ouvrir le stockage qu'une fois. */
function lire(): Donnees {
  const jour = todayISO();
  return {
    profile: loadProfile(),
    nonEnregistre: false,
    pesees: loadSuivi(),
    lu: loadLu(),
    menu: { jour, choix: loadMenu(jour) },
    favoris: loadFavoris(),
    courses: loadCourses(),
    session: { menu: false, favoris: false, courses: false },
  };
}

interface ProfileValue {
  status: Status;
  profile: StoredProfile | null;
  metrics: Metrics | null;
  /** âge recalculé depuis la date de naissance */
  age: number | null;
  /** poids enregistré datant de plus d'une semaine */
  staleWeight: StaleWeight | null;
  /** vrai quand le profil n'a pas pu être enregistré et ne vaut que pour cette session */
  nonEnregistre: boolean;
  /** poids cible choisi à la main sur l'écran « Mon poids » ; `null` = automatique */
  targetKey: CleCible | null;
  setTargetKey: (key: CleCible) => void;
  save: (input: ProfileInput) => void;
  setGoal: (goal: GoalKey) => void;
  /** filtres d'ingrédients, réglés sur l'écran « Ce que je mange » */
  setExcluded: (excluded: Exclusion[]) => void;
  /** les pesées et ce qu'elles disent, recalculé à chaque changement */
  suivi: Suivi;
  /** les identifiants des notions du cours déjà lues */
  lu: string[];
  marquerNotionLue: (slug: string) => void;
  oublierNotionLue: (slug: string) => void;
  /**
   * L'encart du cours a-t-il été rangé pour cette session ?
   *
   * Le seul état d'interface de ce fournisseur, et il y est parce qu'il concerne le cours comme
   * `lu`, et parce qu'il doit valoir pour l'application entière : « Plus tard » sur l'écran des
   * chiffres ne doit pas laisser le même encart réapparaître sur celui du poids trois secondes
   * après. Non persisté, à dessein — c'est un report, pas un refus.
   */
  coursRepousse: boolean;
  repousserCours: () => void;
  /** le plat retenu pour chaque repas de `jourDuMenu` : la clé du repas, le slug de la recette */
  menu: ChoixDuJour;
  /** le jour pour lequel `menu` vaut, et qui sème le tirage des propositions */
  jourDuMenu: string;
  choisirPlat: (repas: CleRepas, slug: string) => void;
  libererPlat: (repas: CleRepas) => void;
  /** à appeler quand un écran qui montre le menu revient au premier plan ; sans effet le même jour */
  verifierLeJour: () => void;
  /** les slugs des recettes gardées, dans l'ordre où elles l'ont été */
  favoris: string[];
  /** garde une recette, ou l'oublie si elle l'était */
  basculerFavori: (slug: string) => void;
  /** la liste de courses : les plats à cuisiner et les articles cochés */
  courses: Courses;
  /** vrai quand la liste n'a pas pu être enregistrée et ne vaut que pour cette session */
  coursesDeSession: boolean;
  /** met des plats sur la liste ; un plat déjà présent change seulement de portions */
  ajouterAuxCourses: (plats: Courses['plats']) => void;
  /** retire un plat ; `restants` est la liste sans lui, pour oublier les coches devenues sans objet */
  retirerDesCourses: (slug: string, restants: Article[]) => void;
  cocherArticle: (coche: Coche, fait: boolean) => void;
  viderCourses: () => void;
  /** rend `false` si l'écriture n'a pas abouti — stockage plein, navigation privée verrouillée */
  ajouterPesee: (pesee: Pesee) => boolean;
  supprimerPesee: (date: string) => void;
  /** remplace les données par celles d'un fichier ; `false` si rien n'a pu être remplacé */
  restaurer: (sauvegarde: Sauvegarde) => boolean;
  reset: () => void;
}

const ProfileContext = createContext<ProfileValue | null>(null);

export function useProfile(): ProfileValue {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useProfile doit être utilisé dans <ProfileProvider>');
  return value;
}

export default function ProfileProvider({ children }: { children: ReactNode }) {
  const [{ profile, nonEnregistre, pesees, lu, menu, favoris, courses, session }, setDonnees] =
    useState<Donnees>(() => (LECTURE_IMMEDIATE ? lire() : vide()));
  const [targetKey, setTargetKey] = useState<CleCible | null>(null);
  const [coursRepousse, setCoursRepousse] = useState(false);

  useEffect(() => {
    // Sur le web seulement : rattrape la lecture qui ne pouvait pas avoir lieu au premier rendu.
    if (LECTURE_IMMEDIATE) return;
    const donnees = lire();
    // Les pesées, le cours, les recettes gardées et la liste de courses comptent même sans
    // profil : on peut avoir tout effacé et gardé sa courbe, lire les seize notions, garder dix
    // recettes ou en mettre trois sur sa liste sans jamais remplir le formulaire. Le menu, lui, ne
    // s'affiche qu'avec un profil.
    if (
      donnees.profile ||
      donnees.pesees.length ||
      donnees.lu.length ||
      donnees.favoris.length ||
      donnees.courses.plats.length
    ) {
      setDonnees(donnees);
    }
  }, []);

  /**
   * Repart d'un menu neuf quand le jour a changé depuis la dernière lecture.
   *
   * Les écrans d'« Aujourd'hui » restent montés d'une visite à l'autre, et un onglet de navigateur
   * peut rester ouvert trois jours : sans cela, le chili choisi hier resterait « au menu » jusqu'au
   * prochain lancement, et les propositions du jour ne changeraient pas. Le même jour, l'état est
   * rendu tel quel — pas de rendu, et surtout pas de relecture qui effacerait un choix que le
   * stockage a refusé et qui ne vaut que pour la session.
   */
  const verifierLeJour = useCallback(() => {
    setDonnees((avant) => {
      const jour = todayISO();
      if (avant.menu.jour === jour) return avant;
      // Un menu de session ne passe pas minuit non plus : il était celui d'hier.
      return {
        ...avant,
        menu: { jour, choix: loadMenu(jour) },
        session: { ...avant.session, menu: false },
      };
    });
  }, []);

  // Le retour au premier plan — application rouverte, onglet réaffiché — est le moment où un jour
  // a le plus de chances d'avoir passé. Les écrans le demandent aussi à leur retour de focus.
  useEffect(() => {
    const abonnement = AppState.addEventListener('change', (etat) => {
      if (etat === 'active') verifierLeJour();
    });
    return () => abonnement.remove();
  }, [verifierLeJour]);

  // Reste l'écran qui ne bouge pas : une fiche ou « Manger » ouverts à 23 h 50 et encore sous les
  // yeux à minuit dix, sans focus ni retour au premier plan pour le signaler. Une minuterie tombe
  // juste après minuit, puis se réarme pour le suivant. La seconde de marge tient compte d'une
  // minuterie qui sonnerait un rien trop tôt : `verifierLeJour` ne ferait alors rien, et plus rien
  // ne la relancerait avant le lendemain.
  useEffect(() => {
    let minuterie: ReturnType<typeof setTimeout>;
    const armer = () => {
      minuterie = setTimeout(() => {
        verifierLeJour();
        armer();
      }, msAvantDemain() + 1000);
    };
    armer();
    return () => clearTimeout(minuterie);
  }, [verifierLeJour]);

  // Un autre onglet a écrit : l'afficher ici aussi. Les écritures relisent de toute façon le
  // stockage (voir `donnees.ts`) ; ceci évite de montrer entre-temps une courbe incomplète.
  useEffect(
    () =>
      surChangementExterne(() =>
        setDonnees((avant) => {
          const donnees = lire();
          // Ce que le stockage a refusé n'y est pas : le relire l'effacerait de l'écran.
          return {
            ...donnees,
            ...(avant.nonEnregistre ? { profile: avant.profile, nonEnregistre: true } : {}),
            ...(avant.session.menu && avant.menu.jour === donnees.menu.jour
              ? { menu: avant.menu }
              : {}),
            ...(avant.session.favoris ? { favoris: avant.favoris } : {}),
            ...(avant.session.courses ? { courses: avant.courses } : {}),
            session: {
              menu: avant.session.menu && avant.menu.jour === donnees.menu.jour,
              favoris: avant.session.favoris,
              courses: avant.session.courses,
            },
          };
        }),
      ),
    [],
  );

  const afficherProfil = useCallback(({ ecrit, profil }: EcritureProfil) => {
    setDonnees((avant) => ({ ...avant, profile: profil, nonEnregistre: !ecrit }));
  }, []);

  const save = useCallback(
    (input: ProfileInput) => {
      afficherProfil(enregistrerProfil(input));
      setTargetKey(null);
    },
    [afficherProfil],
  );

  const setGoal = useCallback(
    (goal: GoalKey) => {
      if (!profile || profile.goal === goal) return;
      const ecriture = modifierProfil(nonEnregistre ? profile : null, { goal });
      if (ecriture) afficherProfil(ecriture);
      // Changer d'objectif invalide le poids cible choisi à la main.
      setTargetKey(null);
    },
    [profile, nonEnregistre, afficherProfil],
  );

  const setExcluded = useCallback(
    (excluded: Exclusion[]) => {
      const ecriture = modifierProfil(nonEnregistre ? profile : null, { excluded });
      if (ecriture) afficherProfil(ecriture);
    },
    [profile, nonEnregistre, afficherProfil],
  );

  /**
   * Affiche les pesées réellement enregistrées, et non celles qu'on voulait écrire : l'état de
   * l'écran doit être celui qui survivra au prochain démarrage, pas une version optimiste.
   */
  const afficherPesees = useCallback(({ ecrit, pesees, profil }: EcriturePesees) => {
    setDonnees((avant) => ({
      ...avant,
      pesees,
      // Un profil refusé par le stockage reste celui de la session.
      profile: avant.nonEnregistre ? avant.profile : (profil ?? avant.profile),
    }));
    return ecrit;
  }, []);

  const ajouterPesee = useCallback(
    (pesee: Pesee) => afficherPesees(enregistrerPesee(pesee)),
    [afficherPesees],
  );

  const supprimerPesee = useCallback(
    (date: string) => {
      afficherPesees(supprimer(date));
    },
    [afficherPesees],
  );

  /** Affiche le menu réellement enregistré — ou celui de la session, si le stockage a refusé. */
  const afficherMenu = useCallback(({ ecrit, choix }: EcritureMenu, jour: string) => {
    setDonnees((avant) => ({
      ...avant,
      menu: { jour, choix },
      session: { ...avant.session, menu: !ecrit },
    }));
  }, []);

  /**
   * Le menu de session à passer à une écriture, s'il y en a un et s'il est bien d'aujourd'hui.
   *
   * La date est celle de l'écriture, pas celle de l'état : une fiche restée ouverte par-dessus
   * minuit écrit dans le menu du nouveau jour, sans hériter de celui de la veille.
   */
  const menuDeSession = useCallback(
    (jour: string) => (session.menu && menu.jour === jour ? menu.choix : null),
    [session.menu, menu],
  );

  const choisirPlat = useCallback(
    (repas: CleRepas, slug: string) => {
      const jour = todayISO();
      afficherMenu(choisir(repas, slug, jour, menuDeSession(jour)), jour);
    },
    [afficherMenu, menuDeSession],
  );

  const libererPlat = useCallback(
    (repas: CleRepas) => {
      const jour = todayISO();
      afficherMenu(liberer(repas, jour, menuDeSession(jour)), jour);
    },
    [afficherMenu, menuDeSession],
  );

  const basculerFavori = useCallback(
    (slug: string) => {
      const { ecrit, favoris: gardees } = basculer(slug, session.favoris ? favoris : null);
      setDonnees((avant) => ({
        ...avant,
        favoris: gardees,
        session: { ...avant.session, favoris: !ecrit },
      }));
    },
    [favoris, session.favoris],
  );

  /** Affiche la liste réellement enregistrée — ou celle de la session, si le stockage a refusé. */
  const afficherCourses = useCallback(({ ecrit, courses: liste }: EcritureCourses) => {
    setDonnees((avant) => ({
      ...avant,
      courses: liste,
      session: { ...avant.session, courses: !ecrit },
    }));
  }, []);

  const coursesDeSession = session.courses ? courses : null;

  const ajouterAuxCourses = useCallback(
    (plats: Courses['plats']) => afficherCourses(ajouterPlats(plats, coursesDeSession)),
    [afficherCourses, coursesDeSession],
  );

  const retirerDesCourses = useCallback(
    (slug: string, restants: Article[]) =>
      afficherCourses(retirerPlat(slug, restants, coursesDeSession)),
    [afficherCourses, coursesDeSession],
  );

  const cocherArticle = useCallback(
    (coche: Coche, fait: boolean) => afficherCourses(cocher(coche, fait, coursesDeSession)),
    [afficherCourses, coursesDeSession],
  );

  const viderCourses = useCallback(() => afficherCourses(vider()), [afficherCourses]);

  /**
   * Note qu'une notion a été lue.
   *
   * Appelé au montage de la page de la notion, pas sur un bouton : le geste de l'ouvrir *est* la
   * déclaration, et un « J'ai compris » à cocher ferait du cours un formulaire. Idempotent côté
   * stockage, donc relire une notion n'écrit rien.
   */
  const repousserCours = useCallback(() => setCoursRepousse(true), []);

  const marquerNotionLue = useCallback((slug: string) => {
    setDonnees((avant) => ({ ...avant, lu: marquerLue(slug) }));
  }, []);

  const oublierNotionLue = useCallback((slug: string) => {
    setDonnees((avant) => ({ ...avant, lu: oublierLue(slug) }));
  }, []);

  const restaurer = useCallback((sauvegarde: Sauvegarde) => {
    const reussi = restaurerDonnees(sauvegarde);
    if (reussi) {
      setDonnees(lire());
      setTargetKey(null);
    }
    return reussi;
  }, []);

  /**
   * « Tout effacer » efface aussi les pesées.
   *
   * C'est ce que le bouton promet, et une donnée de santé oubliée dans un coin après un effacement
   * demandé serait la pire des surprises. La sauvegarde JSON existe pour qui veut les garder.
   *
   * L'état est relu plutôt que vidé : si l'effacement échoue, l'écran doit montrer ce qui reste.
   */
  const reset = useCallback(() => {
    effacerDonnees();
    setDonnees(lire());
    setTargetKey(null);
  }, []);

  const age = profile ? ageFrom(profile.naissance) : null;

  // Déduit du profil et non rangé à côté : chaque écriture devait sinon penser à le tenir à jour,
  // et changer d'objectif l'effaçait.
  const staleWeight = useMemo<StaleWeight | null>(() => {
    if (!profile) return null;
    const date = datePoids(profile);
    return isWeightStale(date) ? { previous: profile.poids, updatedAt: date } : null;
  }, [profile]);

  const metrics = useMemo(() => {
    if (!profile || age === null) return null;
    return computeMetrics({
      sexe: profile.sexe,
      age: String(age),
      taille: profile.taille,
      poids: profile.poids,
      daily: profile.daily,
      sessions: profile.sessions,
      goal: profile.goal,
    });
  }, [profile, age]);

  // Le poids du profil, et non la dernière pesée : c'est sur lui que le plan en cours a été
  // calculé, donc lui qui dit si ce plan est encore d'actualité.
  const suivi = useMemo(
    () => construireSuivi(pesees, profile ? nombreSaisi(profile.poids) : null),
    [pesees, profile],
  );

  const value = useMemo<ProfileValue>(
    () => ({
      status: profile ? 'ready' : 'empty',
      profile,
      metrics,
      age,
      staleWeight,
      nonEnregistre,
      targetKey,
      setTargetKey,
      save,
      setGoal,
      setExcluded,
      suivi,
      lu,
      marquerNotionLue,
      oublierNotionLue,
      coursRepousse,
      repousserCours,
      menu: menu.choix,
      jourDuMenu: menu.jour,
      choisirPlat,
      libererPlat,
      verifierLeJour,
      favoris,
      basculerFavori,
      courses,
      coursesDeSession: session.courses,
      ajouterAuxCourses,
      retirerDesCourses,
      cocherArticle,
      viderCourses,
      ajouterPesee,
      supprimerPesee,
      restaurer,
      reset,
    }),
    [
      profile,
      metrics,
      age,
      staleWeight,
      nonEnregistre,
      targetKey,
      save,
      setGoal,
      setExcluded,
      suivi,
      lu,
      marquerNotionLue,
      oublierNotionLue,
      coursRepousse,
      repousserCours,
      menu,
      choisirPlat,
      libererPlat,
      verifierLeJour,
      favoris,
      basculerFavori,
      courses,
      session.courses,
      ajouterAuxCourses,
      retirerDesCourses,
      cocherArticle,
      viderCourses,
      ajouterPesee,
      supprimerPesee,
      restaurer,
      reset,
    ],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}
