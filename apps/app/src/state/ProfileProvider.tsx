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
import { ageFrom, isWeightStale } from '@vitae/core/date';
import {
  type EcriturePesees,
  type EcritureProfil,
  effacerDonnees,
  enregistrerPesee,
  enregistrerProfil,
  modifierProfil,
  restaurerDonnees,
  supprimerPesee as supprimer,
} from '@vitae/core/donnees';
import type { Exclusion } from '@vitae/core/recipes';
import type { Sauvegarde } from '@vitae/core/sauvegarde';
import type { StaleWeight } from '@vitae/core/state';
import {
  datePoids,
  loadLu,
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
}

const VIDE: Donnees = { profile: null, nonEnregistre: false, pesees: [], lu: [] };

/** Tout ce qui est persisté, lu d'un bloc pour n'ouvrir le stockage qu'une fois. */
function lire(): Donnees {
  return { profile: loadProfile(), nonEnregistre: false, pesees: loadSuivi(), lu: loadLu() };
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
  const [{ profile, nonEnregistre, pesees, lu }, setDonnees] = useState<Donnees>(() =>
    LECTURE_IMMEDIATE ? lire() : VIDE,
  );
  const [targetKey, setTargetKey] = useState<CleCible | null>(null);
  const [coursRepousse, setCoursRepousse] = useState(false);

  useEffect(() => {
    // Sur le web seulement : rattrape la lecture qui ne pouvait pas avoir lieu au premier rendu.
    if (LECTURE_IMMEDIATE) return;
    const donnees = lire();
    // Les pesées et le cours comptent même sans profil : on peut avoir tout effacé et gardé sa
    // courbe, ou lire les seize notions sans jamais remplir le formulaire.
    if (donnees.profile || donnees.pesees.length || donnees.lu.length) setDonnees(donnees);
  }, []);

  // Un autre onglet a écrit : l'afficher ici aussi. Les écritures relisent de toute façon le
  // stockage (voir `donnees.ts`) ; ceci évite de montrer entre-temps une courbe incomplète.
  useEffect(
    () =>
      surChangementExterne(() =>
        setDonnees((avant) => {
          const donnees = lire();
          // Un profil que le stockage a refusé n'y est pas : le relire l'effacerait de l'écran.
          return avant.nonEnregistre
            ? { ...donnees, profile: avant.profile, nonEnregistre: true }
            : donnees;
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
      ajouterPesee,
      supprimerPesee,
      restaurer,
      reset,
    ],
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}
