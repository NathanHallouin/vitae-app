/**
 * La liste de courses : lire une ligne d'ingrédient, et n'additionner que ce qui est sûr.
 *
 * La règle qui tient tout le fichier : dans le doute, deux lignes restent deux lignes. Une liste
 * un peu longue se lit ; une liste qui a fondu le citron dans son jus envoie acheter la mauvaise
 * chose, et on ne s'en aperçoit qu'en cuisine.
 *
 * `bun test`
 */

import { describe, expect, test } from 'bun:test';
import {
  type Article,
  aCuisinerPourLeMenu,
  compteurCourses,
  estCoche,
  lireLigne,
  listeDeCourses,
  type PlatACuisiner,
  portionsACuisiner,
  resteAMettre,
  TEXTES_COURSES,
  texteAPartager,
} from './courses';

const plat = (slug: string, ingredients: string[]): PlatACuisiner => ({
  slug,
  titre: slug.toUpperCase(),
  portions: 4,
  portionsRecette: 4,
  ingredients,
});

const textes = (articles: Article[]) => articles.map((a) => a.texte);

describe('lire une ligne', () => {
  test('lit quantité, famille et nom', () => {
    expect(lireLigne('600 g de bœuf haché à 5 %')).toMatchObject({
      quantite: 600,
      famille: 'masse',
      nom: 'boeuf hache a 5 %',
    });
    expect(lireLigne('1,2 kg de paleron de bœuf')).toMatchObject({
      quantite: 1200,
      famille: 'masse',
    });
    expect(lireLigne('2 cuillères à soupe d’huile d’olive')).toMatchObject({
      quantite: 2,
      famille: 'cs',
      nom: 'huile d olive',
    });
    expect(lireLigne('3 gousses d’ail')).toMatchObject({ famille: 'unite:gousse', nom: 'ail' });
    expect(lireLigne('2 oignons')).toMatchObject({ quantite: 2, famille: 'piece', nom: 'oignon' });
    expect(lireLigne('120 g de quinoa (poids cru)')).toMatchObject({
      nom: 'quinoa',
      precision: '(poids cru)',
    });
    expect(lireLigne('Sel, poivre')).toBeNull();
  });

  test('ramène les volumes au millilitre, et distingue soupe et café', () => {
    expect(lireLigne('20 cl de lait')).toMatchObject({ quantite: 200, famille: 'volume' });
    expect(lireLigne('1 litre de bouillon')).toMatchObject({ quantite: 1000, famille: 'volume' });
    expect(lireLigne('1 cuillère à café de cumin')).toMatchObject({ famille: 'cc', nom: 'cumin' });
  });

  test('l’apostrophe droite et la typographique donnent le même nom', () => {
    expect(lireLigne("3 gousses d'ail")?.nom).toBe(lireLigne('3 gousses d’ail')?.nom);
  });

  test('ce qui suit la première virgule est une précision, pas le nom', () => {
    expect(lireLigne('2 pavés de saumon de 150 g, avec la peau')).toMatchObject({
      famille: 'unite:pave',
      nom: 'saumon de 150 g',
      precision: ', avec la peau',
    });
  });

  test('un mot qui n’est pas un contenant reste dans le nom', () => {
    // « poivrons » n'est pas une unité : la suite n'est pas « des couleurs différentes » à acheter.
    expect(lireLigne('3 poivrons de couleurs différentes')).toMatchObject({
      famille: 'piece',
      nom: 'poivron de couleur differente',
    });
    expect(lireLigne('1 oignon rouge')).toMatchObject({ famille: 'piece', nom: 'oignon rouge' });
  });
});

describe('la liste', () => {
  test('additionne ce qui est sûr', () => {
    const l = listeDeCourses([
      plat('a', ['2 oignons', '3 gousses d’ail', '500 g de tomates concassées']),
      plat('b', ['1 oignon', '2 gousses d’ail', '0,3 kg de tomates concassées']),
    ]);
    expect(textes(l.comptes)).toEqual([
      '5 gousses d’ail',
      '3 oignons',
      '800 g de tomates concassées',
    ]);
    expect(l.comptes[1].recettes).toEqual(['A', 'B']);
  });

  test('ne fusionne pas deux unités étrangères, ni deux noms voisins', () => {
    const LIGNES = [
      '1 citron',
      '2 cuillères à soupe de jus de citron',
      '1 oignon',
      '1 oignon rouge',
      '200 g de riz',
      '1 sachet de riz',
      '1 cuillère à soupe de cumin',
      '1 cuillère à café de cumin',
    ];
    expect(listeDeCourses([plat('a', LIGNES)]).comptes).toHaveLength(LIGNES.length);
  });

  test('met les portions à l’échelle avant d’additionner', () => {
    expect(
      listeDeCourses([
        { ...plat('a', ['400 g de haricots rouges cuits']), portions: 2, portionsRecette: 4 },
      ]).comptes[0].texte,
    ).toBe('200 g de haricots rouges cuits');
    const deux = listeDeCourses([
      { ...plat('a', ['400 g de haricots rouges cuits']), portions: 2, portionsRecette: 4 },
      { ...plat('b', ['200 g de haricots rouges cuits']), portions: 6, portionsRecette: 4 },
    ]);
    expect(deux.comptes[0].texte).toBe('500 g de haricots rouges cuits');
  });

  test('passe au kilo et au litre à partir de mille', () => {
    const l = listeDeCourses([
      plat('a', ['600 g de poulet', '50 cl de bouillon']),
      plat('b', ['600 g de poulet', '70 cl de bouillon']),
    ]);
    expect(textes(l.comptes)).toEqual(['1,2 l de bouillon', '1,2 kg de poulet']);
  });

  test('garde l’unité des recettes quand elles s’accordent', () => {
    const l = listeDeCourses([plat('a', ['20 cl de lait']), plat('b', ['25 cl de lait'])]);
    expect(textes(l.comptes)).toEqual(['45 cl de lait']);
    const mixte = listeDeCourses([plat('a', ['20 cl de lait']), plat('b', ['100 ml de lait'])]);
    expect(textes(mixte.comptes)).toEqual(['300 ml de lait']);
  });

  test('accorde l’unité et le nom à la somme', () => {
    const l = listeDeCourses([
      plat('a', ['1 gousse d’ail', '1 poivron rouge', '1 cuillère à soupe d’huile']),
      plat('b', ['1 gousse d’ail', '2 poivrons rouges', '2 cuillères à soupe d’huile']),
    ]);
    expect(textes(l.comptes)).toEqual([
      '2 gousses d’ail',
      '3 cuillères à soupe d’huile',
      '3 poivrons rouges',
    ]);
  });

  test('accorde tout le nom quand aucune recette ne l’écrit au pluriel', () => {
    const deuxFois = (ligne: string) =>
      listeDeCourses([plat('a', [ligne]), plat('b', [ligne])]).comptes[0].texte;
    expect(deuxFois('1 oignon rouge')).toBe('2 oignons rouges');
    expect(deuxFois('1 oignon nouveau')).toBe('2 oignons nouveaux');
    expect(deuxFois('1 morceau de gingembre')).toBe('2 morceaux de gingembre');
    // L'adverbe ne s'accorde pas, et ce qui suit une préposition non plus.
    expect(deuxFois('1 banane bien mûre')).toBe('2 bananes bien mûres');
    expect(deuxFois('1 carotte en rondelles')).toBe('2 carottes en rondelles');
    expect(deuxFois('1 œuf très frais')).toBe('2 œufs très frais');
  });

  test('un pluriel en « x » retrouve son singulier', () => {
    const l = listeDeCourses([plat('a', ['2 poireaux']), plat('b', ['1 poireau'])]);
    expect(textes(l.comptes)).toEqual(['3 poireaux']);
  });

  test('au kilo et au litre, des décimales et non des fractions', () => {
    // « 1 ⅓ kg » ne se lit sur aucune étiquette.
    const l = listeDeCourses([
      plat('a', ['650 g de brocolis', '50 cl de bouillon']),
      plat('b', ['680 g de brocolis', '75 cl de bouillon']),
    ]);
    expect(textes(l.comptes)).toEqual(['1,25 l de bouillon', '1,33 kg de brocolis']);
  });

  test('ce qui ne se compte pas se découpe et ne se répète pas', () => {
    const l = listeDeCourses([
      plat('a', ['Sel, poivre', 'Le jus d’un citron']),
      plat('b', ['Sel, poivre, thym']),
    ]);
    expect(textes(l.divers)).toEqual(['Le jus d’un citron', 'Poivre', 'Sel', 'Thym']);
    expect(l.divers[2].recettes).toEqual(['A', 'B']);
  });

  test('une seule ligne garde sa précision ; une addition la perd', () => {
    const seule = listeDeCourses([
      plat('a', ['120 g de quinoa (poids cru)', '2 pavés de saumon de 150 g, avec la peau']),
    ]);
    expect(textes(seule.comptes)).toEqual([
      '120 g de quinoa (poids cru)',
      '2 pavés de saumon de 150 g, avec la peau',
    ]);
    const deux = listeDeCourses([
      plat('a', ['120 g de quinoa (poids cru)']),
      plat('b', ['80 g de quinoa']),
    ]);
    expect(textes(deux.comptes)).toEqual(['200 g de quinoa']);
  });

  test('une ligne seule mise à l’échelle se lit comme sur la fiche', () => {
    const l = listeDeCourses([{ ...plat('a', ['2 oignons']), portions: 2, portionsRecette: 4 }]);
    expect(textes(l.comptes)).toEqual(['1 oignon']);
  });

  test('chaque article a une clé à lui', () => {
    const l = listeDeCourses([
      plat('a', ['200 g de riz', '1 sachet de riz', 'Sel, poivre', '2 oignons']),
    ]);
    const cles = [...l.comptes, ...l.divers].map((a) => a.cle);
    expect(new Set(cles).size).toBe(cles.length);
  });

  test('aucun plat : une liste vide, pas une exception', () => {
    expect(listeDeCourses([])).toEqual({ comptes: [], divers: [] });
  });

  test('un plat sans portions utilisables est ignoré plutôt que de diviser par zéro', () => {
    const casse = { ...plat('a', ['2 oignons']), portionsRecette: 0 };
    expect(listeDeCourses([casse])).toEqual({ comptes: [], divers: [] });
  });
});

describe('les coches', () => {
  test('une coche tombe quand la quantité change', () => {
    expect(
      estCoche({ cle: 'k', texte: '3 oignons', recettes: [] }, [{ cle: 'k', texte: '2 oignons' }]),
    ).toBe(false);
    expect(
      estCoche({ cle: 'k', texte: '3 oignons', recettes: [] }, [{ cle: 'k', texte: '3 oignons' }]),
    ).toBe(true);
  });

  test('le texte partagé omet les articles cochés et tient en une ligne par article', () => {
    const l = listeDeCourses([plat('a', ['2 oignons', '3 gousses d’ail', 'Sel, poivre'])]);
    const oignons = l.comptes.find((a) => a.texte === '2 oignons');
    const texte = texteAPartager(l, oignons ? [{ cle: oignons.cle, texte: oignons.texte }] : []);
    expect(texte.split('\n')).toEqual([
      'Liste de courses',
      '',
      '– 3 gousses d’ail',
      '',
      'Assaisonnements, et ce qui ne se compte pas',
      '– Poivre',
      '– Sel',
    ]);
  });

  test('tout est coché : le texte le dit au lieu de partager un titre seul', () => {
    const l = listeDeCourses([plat('a', ['2 oignons'])]);
    const texte = texteAPartager(
      l,
      l.comptes.map((a) => ({ cle: a.cle, texte: a.texte })),
    );
    expect(texte).toBe('Liste de courses\n\nTout est pris.');
  });
});

describe('ce qu’on met sur la liste', () => {
  test('on cuisine la recette entière, ou sa part si elle est plus grande', () => {
    // Un chili pour quatre dont on mange une portion et demie se cuisine pour quatre : on
    // n'achète pas trois huitièmes de boîte de haricots.
    expect(portionsACuisiner(4, 1.5)).toBe(4);
    expect(portionsACuisiner(1, 1.5)).toBe(1.5);
    expect(portionsACuisiner(2, 2)).toBe(2);
    // Arrondi au demi supérieur : il vaut mieux un reste qu'un manque.
    expect(portionsACuisiner(1, 1.2)).toBe(1.5);
  });

  test('le même plat retenu à deux repas se cuisine une fois, pour les deux', () => {
    const prevuePour = (slug: string) => ({ emince: 2, chili: 4 })[slug];
    // Deux portions à midi, deux le soir, d'une recette écrite pour deux : quatre portions à
    // acheter, pas deux. La liste ne garde qu'une ligne par plat ; c'est donc ici que les deux
    // repas s'additionnent.
    expect(
      aCuisinerPourLeMenu(
        [
          { slug: 'emince', portions: 2 },
          { slug: 'emince', portions: 2 },
        ],
        prevuePour,
      ),
    ).toEqual([{ slug: 'emince', portions: 4 }]);
    // Une portion et demie deux fois tient dans un chili pour quatre ; l'ordre est celui du menu.
    expect(
      aCuisinerPourLeMenu(
        [
          { slug: 'chili', portions: 1.5 },
          { slug: 'emince', portions: 1 },
          { slug: 'chili', portions: 1.5 },
        ],
        prevuePour,
      ),
    ).toEqual([
      { slug: 'chili', portions: 4 },
      { slug: 'emince', portions: 2 },
    ]);
    expect(aCuisinerPourLeMenu([{ slug: 'disparue', portions: 1 }], prevuePour)).toEqual([]);
  });

  test('depuis la fiche, la liste doit dire exactement les portions réglées', () => {
    const liste = [{ slug: 'chili', portions: 6 }];
    expect(resteAMettre([{ slug: 'chili', portions: 6 }], liste, false)).toEqual([]);
    expect(resteAMettre([{ slug: 'chili', portions: 4 }], liste, false)).toEqual([
      { slug: 'chili', portions: 4 },
    ]);
    expect(resteAMettre([{ slug: 'dahl', portions: 2 }], liste, false)).toEqual([
      { slug: 'dahl', portions: 2 },
    ]);
  });

  test('depuis le menu, on ne retire rien à ce qui est déjà prévu en plus grand', () => {
    // Le chili réglé pour six sur sa fiche — on reçoit — ne retombe pas à quatre parce que le
    // menu du jour n'en demande que quatre : la liste couvre déjà le menu.
    const liste = [
      { slug: 'chili', portions: 6 },
      { slug: 'dahl', portions: 2 },
    ];
    const menu = [
      { slug: 'chili', portions: 4 },
      { slug: 'dahl', portions: 4 },
      { slug: 'tofu', portions: 2 },
    ];
    expect(resteAMettre(menu, liste, true)).toEqual([
      { slug: 'dahl', portions: 4 },
      { slug: 'tofu', portions: 2 },
    ]);
    expect(resteAMettre([{ slug: 'chili', portions: 4 }], liste, true)).toEqual([]);
  });

  test('retirer un plat se dit avec son titre', () => {
    expect(TEXTES_COURSES.retirerLePlat('Chili con carne')).toBe(
      'Retirer « Chili con carne » de la liste',
    );
  });

  test('le compteur accorde plats et articles', () => {
    expect(compteurCourses(0, 0)).toBe('Aucun plat sur la liste');
    expect(compteurCourses(1, 1)).toBe('1 plat · 1 article');
    expect(compteurCourses(3, 14)).toBe('3 plats · 14 articles');
    expect(compteurCourses(1, 0)).toBe('1 plat · aucun article');
  });

  test('les libellés', () => {
    expect(TEXTES_COURSES.titre).toBe('Liste de courses');
    expect(TEXTES_COURSES.ajouter).toBe('Ajouter à la liste de courses');
    expect(TEXTES_COURSES.ajouterMenu).toBe('Mettre ces plats sur la liste de courses');
    expect(TEXTES_COURSES.partager).toBe('Partager la liste');
    expect(TEXTES_COURSES.vider).toBe('Vider la liste');
    expect(TEXTES_COURSES.divers).toBe('Assaisonnements, et ce qui ne se compte pas');
    expect(TEXTES_COURSES.vide.length).toBeGreaterThan(20);
    expect(TEXTES_COURSES.copie.length).toBeGreaterThan(10);
  });
});

describe('sans classement à la française', () => {
  test('la liste se construit quand même, dans l’ordre des caractères', async () => {
    // `Intl.Collator` était construit au chargement du module : sur un moteur qui ne le fournit
    // pas, c'est tout écran important la liste qui serait tombé, pas seulement le tri.
    const vrai = Intl.Collator;
    // @ts-expect-error on simule un moteur sans `Intl.Collator`
    Intl.Collator = () => {
      throw new Error('pas de classement ici');
    };
    try {
      const sansIntl = await import(`./courses.ts?sans-intl=${Date.now()}`);
      const liste = sansIntl.listeDeCourses([
        plat('a', ['200 g de riz', '2 oignons']),
        plat('b', ['150 g de riz', '1 carotte']),
      ]);
      expect(liste.comptes.map((a: Article) => a.texte)).toEqual([
        '1 carotte',
        '2 oignons',
        '350 g de riz',
      ]);
    } finally {
      Intl.Collator = vrai;
    }
  });
});
