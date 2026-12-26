import { describe, expect, test } from 'bun:test';
import {
  appelDuJour,
  ECRANS_MONTES,
  PAGES_DETAIL,
  pageSuivante,
  ROUTE_JOUR,
  SECTIONS,
  sectionDe,
} from './nav';

describe('appelDuJour', () => {
  test('la pesée périmée passe avant tout : c’est le seul cas où il y a un geste à faire', () => {
    expect(appelDuJour({ peseePerimee: true, profilModifie: true })).toBe('peser');
    expect(appelDuJour({ peseePerimee: true, profilModifie: false })).toBe('peser');
  });

  test('un profil modifié signale le calcul qui vient d’être refait', () => {
    expect(appelDuJour({ peseePerimee: false, profilModifie: true })).toBe('recalcule');
  });

  test('le cas ordinaire n’appelle rien : l’écran se lit, il ne réclame pas', () => {
    expect(appelDuJour({ peseePerimee: false, profilModifie: false })).toBeNull();
  });
});

describe('le parcours des pages de détail', () => {
  test('va de l’assiette à l’origine des chiffres, dans cet ordre', () => {
    expect(PAGES_DETAIL.map((p) => p.href)).toEqual([
      '/alimentation',
      '/bouger',
      '/poids',
      '/metabolisme',
    ]);
  });

  test('chaque page annonce la suivante', () => {
    expect(pageSuivante('/alimentation')?.href).toBe('/bouger');
    expect(pageSuivante('/bouger')?.href).toBe('/poids');
    expect(pageSuivante('/poids')?.href).toBe('/metabolisme');
  });

  test('la dernière n’a pas de suite : on revient à « Aujourd’hui »', () => {
    expect(pageSuivante('/metabolisme')).toBeNull();
  });

  test('une adresse hors du parcours n’a pas de suite', () => {
    expect(pageSuivante('/recettes')).toBeNull();
    expect(pageSuivante(ROUTE_JOUR)).toBeNull();
  });
});

describe('plan de navigation', () => {
  test('aucune destination n’est déclarée deux fois', () => {
    expect(new Set(ECRANS_MONTES.map((p) => p.href)).size).toBe(ECRANS_MONTES.length);
  });

  test('chaque écran monté appartient à une section, sinon la barre se vide dessus', () => {
    for (const page of ECRANS_MONTES) {
      expect(sectionDe(page.href)?.cle).toBeDefined();
    }
  });

  test('les adresses sont des chemins absolus, sans barre finale', () => {
    for (const page of [...ECRANS_MONTES, ...SECTIONS.map((s) => ({ href: s.racine }))]) {
      expect(page.href.startsWith('/')).toBe(true);
      expect(page.href.endsWith('/')).toBe(false);
    }
  });

  test('la barre a quatre entrées, et « Aujourd’hui » est la première', () => {
    expect(SECTIONS.map((s) => s.cle)).toEqual(['jour', 'recettes', 'comprendre', 'profil']);
    expect(SECTIONS[0].racine).toBe(ROUTE_JOUR);
  });

  /**
   * La barre du bas partage la largeur d'un téléphone entre quatre libellés. Onze signes, mesuré :
   * au-delà, le libellé est tronqué à 320 points.
   */
  test('les libellés de la barre tiennent dans un quart de la largeur', () => {
    for (const s of SECTIONS) expect(s.label.length).toBeLessThanOrEqual(11);
  });
});

describe('sectionDe', () => {
  test('range chaque écran dans sa section', () => {
    expect(sectionDe(ROUTE_JOUR)?.cle).toBe('jour');
    expect(sectionDe('/recettes')?.cle).toBe('recettes');
    expect(sectionDe('/comprendre')?.cle).toBe('comprendre');
    expect(sectionDe('/profil')?.cle).toBe('profil');
  });

  test('les quatre pages de détail restent sous « Aujourd’hui », d’où on les ouvre', () => {
    const cles = new Set(PAGES_DETAIL.map((p) => sectionDe(p.href)?.cle));
    expect([...cles]).toEqual(['jour']);
  });

  test('un détail reste dans la section de son index', () => {
    expect(sectionDe('/recettes/curry-de-poulet')?.cle).toBe('recettes');
    expect(sectionDe('/comprendre/pourquoi-une-fourchette')?.cle).toBe('comprendre');
    // Les réglages et la confidentialité sont des sous-pages du profil : la barre ne doit pas se
    // vider quand on les ouvre.
    expect(sectionDe('/reglages')?.cle).toBe('profil');
    expect(sectionDe('/confidentialite')?.cle).toBe('profil');
  });

  test('l’accueil n’est dans aucune section', () => {
    expect(sectionDe('/')).toBeNull();
  });

  test('compare sur le segment entier, pas sur le début de chaîne', () => {
    // Sans la coupe au `/`, `/recettes-du-jour` tomberait dans la section des recettes.
    expect(sectionDe('/recettes-du-jour')).toBeNull();
    expect(sectionDe('/comprendre-vite')).toBeNull();
    expect(sectionDe('/aujourdhui-bis')).toBeNull();
  });

  test('chaque section a une racine qui lui appartient', () => {
    for (const s of SECTIONS) expect(sectionDe(s.racine)?.cle).toBe(s.cle);
  });
});
