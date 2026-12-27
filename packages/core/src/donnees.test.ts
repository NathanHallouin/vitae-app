/**
 * Ce que ce fichier protège : les données déjà enregistrées, au moment où l'on en écrit d'autres.
 *
 * Chaque cas ci-dessous a existé. Aucun ne levait d'erreur, et tous se terminaient de la même
 * façon : des pesées ou un avertissement disparus, sans que rien à l'écran ne le dise.
 *
 * `bun test`
 */

import { beforeEach, describe, expect, test } from 'bun:test';
import { isWeightStale } from './date';
import {
  ajouterAuxCourses,
  basculerFavori,
  choisirPlat,
  cocherArticle,
  effacerDonnees,
  enregistrerPesee,
  enregistrerProfil,
  libererPlat,
  modifierProfil,
  restaurerDonnees,
  retirerDesCourses,
  supprimerPesee,
  viderCourses,
} from './donnees';
import {
  COURSES_KEY,
  concerneLesDonnees,
  datePoids,
  FAVORIS_KEY,
  lireSecours,
  loadCourses,
  loadFavoris,
  loadLu,
  loadMenu,
  loadProfile,
  loadSuivi,
  MENU_KEY,
  type ProfileInput,
  parseMenu,
  saveFavoris,
  saveLu,
  saveMenu,
  saveProfile,
  saveSuivi,
  setProfileStore,
} from './storage';

const CLE_SUIVI = 'vitae.v1.suivi';

const PROFIL: ProfileInput = {
  sexe: 'femme',
  naissance: '1992-03-15',
  taille: '168',
  poids: '64',
  daily: 1,
  sessions: 2,
  goal: 'seche',
  excluded: [],
};

const OCTOBRE = new Date('2026-10-01T09:00:00.000Z');
const DECEMBRE = new Date('2026-12-20T09:00:00.000Z');

let contenu: Map<string, string>;
/** Les clés dont l'écriture échoue, comme sur un quota atteint en cours de route. */
let refusees: (key: string) => boolean;

beforeEach(() => {
  contenu = new Map();
  refusees = () => false;
  setProfileStore({
    getItem: (k) => contenu.get(k) ?? null,
    setItem: (k, v) => {
      if (refusees(k)) throw new Error('QuotaExceededError');
      contenu.set(k, v);
    },
    removeItem: (k) => {
      contenu.delete(k);
    },
  });
});

describe('les pesées de deux onglets', () => {
  test('s’ajoutent à ce qui est enregistré, et non à ce que l’onglet avait lu', () => {
    enregistrerPesee({ date: '2026-12-01', poids: 64 });
    // Un autre onglet écrit entre-temps, sans que celui-ci le sache.
    saveSuivi([...loadSuivi(), { date: '2026-12-08', poids: 63.5 }]);

    const { ecrit, pesees } = enregistrerPesee({ date: '2026-12-15', poids: 63 });

    expect(ecrit).toBe(true);
    expect(pesees.map((p) => p.date)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
    expect(loadSuivi()).toEqual(pesees);
  });

  test('en retirer une ne retire qu’elle', () => {
    saveSuivi([
      { date: '2026-12-01', poids: 64 },
      { date: '2026-12-08', poids: 63.5 },
    ]);
    expect(supprimerPesee('2026-12-01').pesees).toEqual([{ date: '2026-12-08', poids: 63.5 }]);
  });
});

describe('le poids de départ', () => {
  test('se fige à la première pesée, sans rajeunir le profil', () => {
    saveProfile(PROFIL, OCTOBRE);
    const { profil } = enregistrerPesee({ date: '2026-12-01', poids: 66 });
    expect(profil?.poidsDepart).toBe(66);
    expect(profil?.updatedAt).toBe(OCTOBRE.toISOString());

    expect(enregistrerPesee({ date: '2026-12-08', poids: 65 }).profil?.poidsDepart).toBe(66);
  });

  test('ne se pose pas sur une saisie que le métier écarte', () => {
    saveProfile(PROFIL, OCTOBRE);
    expect(
      enregistrerPesee({ date: '2026-12-01', poids: 900 }).profil?.poidsDepart,
    ).toBeUndefined();
  });
});

describe('un historique illisible', () => {
  const FUTUR = JSON.stringify({ v: 2, pesees: [{ date: '2026-01-01', poids: 70 }] });

  for (const [nom, brut] of [
    ['d’une version inconnue', FUTUR],
    ['tronqué', '{"v":1,"pesees":[{"date":"2026-01'],
    ['sans liste', '{"v":1}'],
  ] as const) {
    test(`${nom} est mis de côté avant d’être remplacé`, () => {
      contenu.set(CLE_SUIVI, brut);
      expect(enregistrerPesee({ date: '2026-12-20', poids: 63 }).ecrit).toBe(true);
      expect(loadSuivi()).toEqual([{ date: '2026-12-20', poids: 63 }]);
      expect(lireSecours()).toEqual([brut]);
    });
  }

  test('n’est pas remplacé si la copie ne peut pas s’écrire', () => {
    contenu.set(CLE_SUIVI, FUTUR);
    refusees = (k) => k !== CLE_SUIVI;
    expect(enregistrerPesee({ date: '2026-12-20', poids: 63 }).ecrit).toBe(false);
    expect(contenu.get(CLE_SUIVI)).toBe(FUTUR);
  });

  test('se retrouve dans les secours avant même d’avoir été remplacé', () => {
    contenu.set(CLE_SUIVI, FUTUR);
    expect(lireSecours()).toEqual([FUTUR]);
  });

  test('deux accidents successifs gardent chacun leur copie', () => {
    contenu.set(CLE_SUIVI, FUTUR);
    enregistrerPesee({ date: '2026-12-20', poids: 63 });
    contenu.set(CLE_SUIVI, 'cassé');
    enregistrerPesee({ date: '2026-12-21', poids: 63 });
    expect(lireSecours()).toEqual([FUTUR, 'cassé']);
  });

  test('un historique lisible ne laisse aucune copie', () => {
    enregistrerPesee({ date: '2026-12-20', poids: 63 });
    enregistrerPesee({ date: '2026-12-21', poids: 63 });
    expect(lireSecours()).toEqual([]);
  });
});

describe('la date du poids', () => {
  const perime = () => {
    const profil = loadProfile();
    return profil ? isWeightStale(datePoids(profil), DECEMBRE) : null;
  };

  test('ne bouge pas quand on change d’objectif ou de filtre', () => {
    // Écrit sans `poidsLe`, comme tous les profils d'avant ce champ.
    saveProfile(PROFIL, OCTOBRE);
    modifierProfil(null, { goal: 'masse' }, DECEMBRE);
    modifierProfil(null, { excluded: ['poisson'] }, DECEMBRE);

    expect(loadProfile()?.goal).toBe('masse');
    expect(loadProfile()?.excluded).toEqual(['poisson']);
    // Le profil, lui, a bien été modifié : l'écran d'ouverture en dépend.
    expect(loadProfile()?.updatedAt).toBe(DECEMBRE.toISOString());
    expect(perime()).toBe(true);
  });

  test('repart d’aujourd’hui quand le poids change', () => {
    saveProfile(PROFIL, OCTOBRE);
    enregistrerProfil({ ...PROFIL, poids: '63' }, DECEMBRE);
    expect(perime()).toBe(false);
  });

  test('repart d’aujourd’hui quand un poids périmé est ressaisi à l’identique', () => {
    // Le formulaire vide le champ d'un poids périmé : le retrouver égal, c'est l'avoir retapé.
    saveProfile(PROFIL, OCTOBRE);
    enregistrerProfil(PROFIL, DECEMBRE);
    expect(perime()).toBe(false);
  });

  test('reste celle de la pesée quand seule la taille est corrigée', () => {
    const recent = new Date('2026-12-16T09:00:00.000Z');
    saveProfile(PROFIL, recent);
    const { profil } = enregistrerProfil({ ...PROFIL, taille: '169' }, DECEMBRE);
    expect(profil.poidsLe).toBe(recent.toISOString());
  });

  test('une date illisible est écartée sans perdre le profil', () => {
    saveProfile({ ...PROFIL, poidsLe: 'hier' }, OCTOBRE);
    const profil = loadProfile();
    expect(profil).not.toBeNull();
    expect(profil?.poidsLe).toBeUndefined();
  });
});

describe('un profil que le stockage refuse', () => {
  test('reste utilisable pour la session, et le dit', () => {
    refusees = () => true;
    const premier = enregistrerProfil(PROFIL, DECEMBRE);
    expect(premier.ecrit).toBe(false);
    expect(premier.profil.poids).toBe('64');

    // Changer d'objectif doit fonctionner ensuite, alors que rien n'est enregistré.
    const second = modifierProfil(premier.profil, { goal: 'masse' }, DECEMBRE);
    expect(second?.ecrit).toBe(false);
    expect(second?.profil.goal).toBe('masse');
    expect(second?.profil.poids).toBe('64');
  });

  test('prime sur l’ancien, resté dans le stockage', () => {
    saveProfile({ ...PROFIL, poids: '70' }, DECEMBRE);
    refusees = () => true;
    const { profil } = enregistrerProfil(PROFIL, DECEMBRE);

    // Repartir du stockage ferait revenir les 70 kg à l'écran au premier filtre coché.
    expect(modifierProfil(profil, { goal: 'masse' }, DECEMBRE)?.profil.poids).toBe('64');

    // Et si la place se libère, c'est bien lui qui s'enregistre.
    refusees = () => false;
    expect(modifierProfil(profil, { goal: 'masse' }, DECEMBRE)?.ecrit).toBe(true);
    expect(loadProfile()?.poids).toBe('64');
  });

  test('modifier un profil qui n’existe pas n’en crée pas', () => {
    expect(modifierProfil(null, { goal: 'masse' }, DECEMBRE)).toBeNull();
    expect(loadProfile()).toBeNull();
  });
});

describe('restaurer une sauvegarde', () => {
  const sauvegarde = () => {
    const profil = { ...PROFIL, v: 3, poids: '70', updatedAt: OCTOBRE.toISOString() };
    return {
      profil,
      pesees: [{ date: '2026-09-01', poids: 70 }],
      lu: ['les-seances'],
      favoris: ['chili'],
    };
  };

  test('remplace tout, et garde l’âge du poids', () => {
    saveFavoris(['dahl']);
    expect(restaurerDonnees(sauvegarde(), DECEMBRE)).toBe(true);
    const profil = loadProfile();
    expect(profil?.poids).toBe('70');
    expect(profil && isWeightStale(datePoids(profil), DECEMBRE)).toBe(true);
    expect(loadSuivi()).toHaveLength(1);
    expect(loadLu()).toEqual(['les-seances']);
    // Remplacés, et non ajoutés : restaurer rend l'état du fichier, pas un mélange des deux.
    expect(loadFavoris()).toEqual(['chili']);
  });

  test('un fichier d’avant les recettes gardées laisse celles de l’appareil', () => {
    saveFavoris(['dahl']);
    expect(restaurerDonnees({ ...sauvegarde(), favoris: null }, DECEMBRE)).toBe(true);
    expect(loadProfile()?.poids).toBe('70');
    expect(loadFavoris()).toEqual(['dahl']);
  });

  for (const cle of ['vitae.v1.profile', CLE_SUIVI, 'vitae.v1.lu', FAVORIS_KEY]) {
    test(`un refus sur ${cle} se signale et laisse les données d’avant intactes`, () => {
      saveProfile(PROFIL, DECEMBRE);
      saveSuivi([{ date: '2026-12-01', poids: 64 }]);
      saveLu(['pourquoi-une-fourchette']);
      saveFavoris(['dahl']);
      const avant = new Map(contenu);
      // Seul le contenu restauré est refusé : remettre l'ancien, plus petit, doit passer.
      let refus = 1;
      refusees = (k) => k === cle && refus-- > 0;

      expect(restaurerDonnees(sauvegarde(), DECEMBRE)).toBe(false);
      expect(contenu).toEqual(avant);
    });
  }

  test('un échec sur un appareil vierge ne laisse pas une moitié de sauvegarde', () => {
    refusees = (k) => k === CLE_SUIVI;
    expect(restaurerDonnees(sauvegarde(), DECEMBRE)).toBe(false);
    expect(loadProfile()).toBeNull();
  });
});

describe('tout effacer', () => {
  test('emporte aussi les copies de secours, et laisse les lectures', () => {
    saveProfile(PROFIL, DECEMBRE);
    saveLu(['les-seances']);
    contenu.set(CLE_SUIVI, 'cassé');
    enregistrerPesee({ date: '2026-12-20', poids: 63 });

    expect(effacerDonnees()).toBe(true);
    expect([...contenu.keys()]).toEqual(['vitae.v1.lu']);
  });

  test('efface un historique illisible sans en garder de copie', () => {
    contenu.set(CLE_SUIVI, 'cassé');
    effacerDonnees();
    expect(contenu.size).toBe(0);
  });
});

describe('le menu du jour', () => {
  const HIER = '2026-12-26';
  const JOUR = '2026-12-27';

  test('un menu d’hier ne compte plus', () => {
    saveMenu({ midi: 'chili-con-carne' }, HIER);
    expect(loadMenu(JOUR)).toEqual({});
    expect(loadMenu(HIER)).toEqual({ midi: 'chili-con-carne' });
  });

  test('choisir aujourd’hui n’hérite pas des repas d’hier', () => {
    saveMenu({ soir: 'dahl' }, HIER);
    expect(choisirPlat('midi', 'chili', JOUR)).toEqual({ ecrit: true, choix: { midi: 'chili' } });
    expect(loadMenu(JOUR)).toEqual({ midi: 'chili' });
  });

  test('choisir relit avant d’écrire : un autre onglet a pu choisir le dîner', () => {
    choisirPlat('midi', 'chili', JOUR);
    // Un autre onglet écrit entre-temps, sans que celui-ci le sache.
    saveMenu({ ...loadMenu(JOUR), soir: 'dahl' }, JOUR);
    expect(choisirPlat('matin', 'porridge', JOUR).choix).toEqual({
      matin: 'porridge',
      midi: 'chili',
      soir: 'dahl',
    });
  });

  test('un second choix pour le même repas remplace le premier', () => {
    choisirPlat('midi', 'chili', JOUR);
    expect(choisirPlat('midi', 'curry', JOUR).choix).toEqual({ midi: 'curry' });
  });

  test('libérer un repas laisse les autres', () => {
    choisirPlat('midi', 'chili', JOUR);
    choisirPlat('soir', 'dahl', JOUR);
    expect(libererPlat('midi', JOUR)).toEqual({ ecrit: true, choix: { soir: 'dahl' } });
    expect(libererPlat('matin', JOUR).choix).toEqual({ soir: 'dahl' });
  });

  test('une clé de repas inconnue ou un slug qui n’est pas une chaîne tombent seuls', () => {
    const brut = JSON.stringify({ v: 1, jour: JOUR, repas: { midi: 'a', gouter: 'b', soir: 3 } });
    expect(parseMenu(brut, JOUR)).toEqual({ midi: 'a' });
  });

  test('ce qui ne se lit pas vaut un menu vide', () => {
    expect(parseMenu(null, JOUR)).toEqual({});
    expect(parseMenu('{', JOUR)).toEqual({});
    expect(parseMenu('[]', JOUR)).toEqual({});
    expect(parseMenu(JSON.stringify({ v: 2, jour: JOUR, repas: { midi: 'a' } }), JOUR)).toEqual({});
    expect(parseMenu(JSON.stringify({ v: 1, jour: JOUR, repas: 'midi' }), JOUR)).toEqual({});
    expect(parseMenu(JSON.stringify({ v: 1, repas: { midi: 'a' } }), JOUR)).toEqual({});
  });

  test('stockage refusé : le choix vaut pour la session, et l’écran le sait', () => {
    choisirPlat('soir', 'dahl', JOUR);
    refusees = (k) => k === MENU_KEY;
    expect(choisirPlat('midi', 'chili', JOUR)).toEqual({
      ecrit: false,
      choix: { midi: 'chili', soir: 'dahl' },
    });
    expect(libererPlat('soir', JOUR)).toEqual({ ecrit: false, choix: {} });
  });

  test('deux choix que le stockage refuse se cumulent pour la session', () => {
    // Sans cela, relire un stockage resté vide ferait oublier le déjeuner au moment de choisir le
    // dîner : la session n'aurait jamais plus d'un plat.
    refusees = (k) => k === MENU_KEY;
    const midi = choisirPlat('midi', 'chili', JOUR);
    expect(midi).toEqual({ ecrit: false, choix: { midi: 'chili' } });
    const soir = choisirPlat('soir', 'dahl', JOUR, midi.choix);
    expect(soir).toEqual({ ecrit: false, choix: { midi: 'chili', soir: 'dahl' } });
    expect(libererPlat('midi', JOUR, soir.choix)).toEqual({
      ecrit: false,
      choix: { soir: 'dahl' },
    });
  });

  test('« tout effacer » efface le menu', () => {
    choisirPlat('midi', 'chili', JOUR);
    expect(effacerDonnees()).toBe(true);
    expect(loadMenu(JOUR)).toEqual({});
    expect(contenu.has(MENU_KEY)).toBe(false);
  });

  test('un menu choisi dans un autre onglet concerne celui-ci', () => {
    expect(concerneLesDonnees(MENU_KEY)).toBe(true);
  });
});

describe('les recettes gardées', () => {
  test('garder puis oublier, du même geste', () => {
    expect(basculerFavori('chili')).toEqual({ ecrit: true, favoris: ['chili'] });
    expect(basculerFavori('dahl').favoris).toEqual(['chili', 'dahl']);
    expect(basculerFavori('chili').favoris).toEqual(['dahl']);
    expect(loadFavoris()).toEqual(['dahl']);
  });

  test('garder relit avant d’écrire : un autre onglet a pu en garder une', () => {
    basculerFavori('chili');
    saveFavoris([...loadFavoris(), 'dahl']);
    expect(basculerFavori('curry').favoris).toEqual(['chili', 'dahl', 'curry']);
  });

  test('stockage refusé : le favori vaut pour la session', () => {
    refusees = (k) => k === FAVORIS_KEY;
    const premier = basculerFavori('chili');
    expect(premier).toEqual({ ecrit: false, favoris: ['chili'] });
    // La session prime sur un stockage resté vide, sans quoi le second favori effacerait le premier.
    const second = basculerFavori('dahl', premier.favoris);
    expect(second).toEqual({ ecrit: false, favoris: ['chili', 'dahl'] });
    expect(basculerFavori('chili', second.favoris).favoris).toEqual(['dahl']);
    expect(loadFavoris()).toEqual([]);
  });

  test('ce qui ne se lit pas vaut aucune recette gardée', () => {
    contenu.set(FAVORIS_KEY, '{cassé');
    expect(loadFavoris()).toEqual([]);
    contenu.set(FAVORIS_KEY, JSON.stringify({ chili: true }));
    expect(loadFavoris()).toEqual([]);
    contenu.set(FAVORIS_KEY, JSON.stringify(['chili', 3, 'chili', null, 'dahl']));
    expect(loadFavoris()).toEqual(['chili', 'dahl']);
  });

  test('« tout effacer » efface les favoris', () => {
    basculerFavori('chili');
    expect(effacerDonnees()).toBe(true);
    expect(contenu.has(FAVORIS_KEY)).toBe(false);
  });

  test('une recette gardée dans un autre onglet concerne celui-ci', () => {
    expect(concerneLesDonnees(FAVORIS_KEY)).toBe(true);
  });
});

describe('la liste de courses', () => {
  const VIDE = { plats: [], faits: [] };

  test('ajouter des plats, puis en retirer un', () => {
    expect(ajouterAuxCourses([{ slug: 'chili', portions: 4 }])).toEqual({
      ecrit: true,
      courses: { plats: [{ slug: 'chili', portions: 4 }], faits: [] },
    });
    ajouterAuxCourses([
      { slug: 'dahl', portions: 2 },
      { slug: 'curry', portions: 3 },
    ]);
    expect(retirerDesCourses('dahl').courses.plats.map((p) => p.slug)).toEqual(['chili', 'curry']);
    expect(loadCourses().plats).toHaveLength(2);
  });

  test('ajouter deux fois le même plat remplace ses portions, sans le dédoubler', () => {
    ajouterAuxCourses([
      { slug: 'chili', portions: 4 },
      { slug: 'dahl', portions: 2 },
    ]);
    expect(ajouterAuxCourses([{ slug: 'chili', portions: 6 }]).courses.plats).toEqual([
      { slug: 'chili', portions: 6 },
      { slug: 'dahl', portions: 2 },
    ]);
  });

  test('ajouter relit avant d’écrire : un autre onglet a pu ajouter un plat', () => {
    ajouterAuxCourses([{ slug: 'chili', portions: 4 }]);
    contenu.set(
      COURSES_KEY,
      JSON.stringify({ v: 1, plats: [{ slug: 'curry', portions: 2 }], faits: [] }),
    );
    expect(
      ajouterAuxCourses([{ slug: 'dahl', portions: 2 }]).courses.plats.map((p) => p.slug),
    ).toEqual(['curry', 'dahl']);
  });

  test('cocher puis décocher un article', () => {
    ajouterAuxCourses([{ slug: 'chili', portions: 4 }]);
    const oignons = { cle: 'piece|oignon', texte: '2 oignons' };
    expect(cocherArticle(oignons, true).courses.faits).toEqual([oignons]);
    // Recocher le même article, dont la quantité a changé, ne laisse pas deux coches pour lui.
    const trois = { cle: 'piece|oignon', texte: '3 oignons' };
    expect(cocherArticle(trois, true).courses.faits).toEqual([trois]);
    expect(cocherArticle(trois, false).courses.faits).toEqual([]);
  });

  test('retirer un plat garde les coches de ce qui reste, et oublie les autres', () => {
    // Sans cet élagage, remettre le plat sur la liste la semaine suivante le montrerait à moitié
    // coché : on rentrerait sans les oignons.
    ajouterAuxCourses([
      { slug: 'chili', portions: 4 },
      { slug: 'dahl', portions: 2 },
    ]);
    const oignons = { cle: 'piece|oignon', texte: '2 oignons' };
    const lentilles = { cle: 'masse|lentille', texte: '200 g de lentilles' };
    cocherArticle(oignons, true);
    cocherArticle(lentilles, true);
    const restants = [{ cle: lentilles.cle, texte: lentilles.texte, recettes: ['Dahl'] }];
    expect(retirerDesCourses('chili', restants).courses).toEqual({
      plats: [{ slug: 'dahl', portions: 2 }],
      faits: [lentilles],
    });
  });

  test('vider rend une liste vide, coches comprises', () => {
    ajouterAuxCourses([{ slug: 'chili', portions: 4 }]);
    cocherArticle({ cle: 'k', texte: 't' }, true);
    expect(viderCourses()).toEqual({ ecrit: true, courses: VIDE });
    expect(loadCourses()).toEqual(VIDE);
  });

  test('la lecture garde ce qui se lit, entrée par entrée', () => {
    contenu.set(
      COURSES_KEY,
      JSON.stringify({
        v: 1,
        plats: [
          { slug: 'chili', portions: 4 },
          { slug: 'chili', portions: 2 },
          { slug: 'zero', portions: 0 },
          { slug: 'trop', portions: 25 },
          { slug: 'texte', portions: '4' },
          { slug: '', portions: 2 },
          { portions: 2 },
          'dahl',
          { slug: 'dahl', portions: 1.5 },
        ],
        faits: [{ cle: 'k', texte: 't' }, { cle: 'k', texte: 'u' }, { cle: 3, texte: 't' }, null],
      }),
    );
    expect(loadCourses()).toEqual({
      plats: [
        { slug: 'chili', portions: 4 },
        { slug: 'dahl', portions: 1.5 },
      ],
      faits: [{ cle: 'k', texte: 't' }],
    });
  });

  test('ce qui ne se lit pas vaut une liste vide', () => {
    for (const brut of ['{', '[]', '"liste"', JSON.stringify({ v: 2, plats: [], faits: [] })]) {
      contenu.set(COURSES_KEY, brut);
      expect(loadCourses()).toEqual(VIDE);
    }
    contenu.set(COURSES_KEY, JSON.stringify({ v: 1, plats: 'chili' }));
    expect(loadCourses()).toEqual(VIDE);
  });

  test('stockage refusé : la liste vaut pour la session, et se cumule', () => {
    refusees = (k) => k === COURSES_KEY;
    const un = ajouterAuxCourses([{ slug: 'chili', portions: 4 }]);
    expect(un).toEqual({
      ecrit: false,
      courses: { plats: [{ slug: 'chili', portions: 4 }], faits: [] },
    });
    const deux = ajouterAuxCourses([{ slug: 'dahl', portions: 2 }], un.courses);
    expect(deux.courses.plats.map((p) => p.slug)).toEqual(['chili', 'dahl']);
    const coche = cocherArticle({ cle: 'k', texte: 't' }, true, deux.courses);
    expect(coche).toEqual({
      ecrit: false,
      courses: { ...deux.courses, faits: [{ cle: 'k', texte: 't' }] },
    });
    expect(retirerDesCourses('chili', undefined, coche.courses).courses.plats).toEqual([
      { slug: 'dahl', portions: 2 },
    ]);
    expect(loadCourses()).toEqual(VIDE);
  });

  test('« tout effacer » efface la liste', () => {
    ajouterAuxCourses([{ slug: 'chili', portions: 4 }]);
    expect(effacerDonnees()).toBe(true);
    expect(contenu.has(COURSES_KEY)).toBe(false);
  });

  test('une liste modifiée dans un autre onglet concerne celui-ci', () => {
    expect(concerneLesDonnees(COURSES_KEY)).toBe(true);
  });
});
