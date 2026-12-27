import { describe, expect, test } from 'bun:test';
import {
  construireSauvegarde,
  lireSauvegarde,
  nomDeFichier,
  sauvegarderLeStockage,
} from './sauvegarde';
import { type StoredProfile, setProfileStore } from './storage';
import type { Pesee } from './suivi';

const PROFIL: StoredProfile = {
  v: 3,
  sexe: 'femme',
  naissance: '1992-03-15',
  taille: '168',
  poids: '64',
  daily: 1,
  sessions: 2,
  goal: 'seche',
  excluded: [],
  updatedAt: '2026-08-01T09:00:00.000Z',
};

const PESEES: Pesee[] = [
  { date: '2026-07-01', poids: 66 },
  { date: '2026-07-08', poids: 65.4 },
  { date: '2026-07-15', poids: 64.8 },
];

/** Un aller-retour complet, qui est le seul usage réel du format. */
function allerRetour(profil: StoredProfile | null, pesees: Pesee[]) {
  return lireSauvegarde(construireSauvegarde(profil, pesees, '2026-08-15'));
}

describe('construireSauvegarde', () => {
  test('produit du JSON lisible par un humain', () => {
    const texte = construireSauvegarde(PROFIL, PESEES, '2026-08-15');
    expect(texte).toContain('\n  "v": 1');
    expect(texte.endsWith('\n')).toBe(true);
    expect(JSON.parse(texte).exporteLe).toBe('2026-08-15');
  });

  test('ne contient rien qui désigne un appareil ou une personne', () => {
    const objet = JSON.parse(construireSauvegarde(PROFIL, PESEES, '2026-08-15'));
    expect(Object.keys(objet).sort()).toEqual([
      'application',
      'exporteLe',
      'favoris',
      'lu',
      'pesees',
      'profil',
      'v',
    ]);
  });
});

describe('les notions lues', () => {
  test('font l’aller-retour avec le reste', () => {
    const texte = construireSauvegarde(PROFIL, PESEES, '2026-08-15', ['pourquoi-une-fourchette']);
    const relu = lireSauvegarde(texte);
    expect(relu.ok).toBe(true);
    if (!relu.ok) return;
    expect(relu.sauvegarde.lu).toEqual(['pourquoi-une-fourchette']);
  });

  test('un fichier antérieur au champ se relit sans lui', () => {
    const relu = lireSauvegarde(
      JSON.stringify({ v: 1, exporteLe: '2026-08-15', profil: PROFIL, pesees: PESEES }),
    );
    expect(relu.ok).toBe(true);
    if (!relu.ok) return;
    expect(relu.sauvegarde.lu).toEqual([]);
  });

  test('ne suffisent pas à faire une sauvegarde restaurable', () => {
    const relu = lireSauvegarde(construireSauvegarde(null, [], '2026-08-15', ['les-seances']));
    expect(relu.ok).toBe(false);
  });
});

describe('les recettes gardées', () => {
  /** Un fichier écrit avant que les favoris n'existent : le champ n'y est pas. */
  const SAUVEGARDE_SANS_FAVORIS = JSON.stringify({
    v: 1,
    exporteLe: '2026-08-15',
    profil: PROFIL,
    pesees: PESEES,
    lu: ['les-seances'],
  });

  const lireOk = (texte: string) => {
    const relu = lireSauvegarde(texte);
    if (!relu.ok) throw new Error(relu.message);
    return relu.sauvegarde;
  };

  test('une sauvegarde d’avant les favoris se relit, et une récente les rend', () => {
    // `null`, et non une liste vide : le fichier n'a rien à dire des recettes gardées, ce qui
    // n'est pas dire qu'il n'y en a aucune. La restauration s'en sert pour ne pas y toucher.
    expect(lireOk(SAUVEGARDE_SANS_FAVORIS).favoris).toBeNull();
    expect(lireOk(construireSauvegarde(PROFIL, [], '2026-12-27')).favoris).toEqual([]);
    expect(
      lireOk(construireSauvegarde(PROFIL, [], '2026-12-27', [], [], ['chili'])).favoris,
    ).toEqual(['chili']);
  });

  test('un champ abîmé ne fait pas refuser le fichier', () => {
    const texte = JSON.stringify({ v: 1, profil: PROFIL, pesees: PESEES, favoris: 'chili' });
    expect(lireOk(texte).favoris).toBeNull();
    const melange = JSON.stringify({ v: 1, profil: PROFIL, pesees: [], favoris: ['a', 3, 'a'] });
    expect(lireOk(melange).favoris).toEqual(['a']);
  });

  test('ne suffisent pas à faire une sauvegarde restaurable', () => {
    expect(lireSauvegarde(construireSauvegarde(null, [], '2026-12-27', [], [], ['chili'])).ok).toBe(
      false,
    );
  });
});

describe('lireSauvegarde', () => {
  test('rend le profil et les pesées après un aller-retour', () => {
    const lu = allerRetour(PROFIL, PESEES);
    expect(lu.ok).toBe(true);
    if (!lu.ok) return;
    expect(lu.sauvegarde.profil?.naissance).toBe('1992-03-15');
    expect(lu.sauvegarde.pesees).toHaveLength(3);
    expect(lu.message).toContain('3 pesées');
  });

  test('accepte une sauvegarde sans profil', () => {
    const lu = allerRetour(null, PESEES);
    expect(lu.ok).toBe(true);
    if (!lu.ok) return;
    expect(lu.sauvegarde.profil).toBeNull();
  });

  test('accepte une sauvegarde sans pesée', () => {
    const lu = allerRetour(PROFIL, []);
    expect(lu.ok).toBe(true);
    if (!lu.ok) return;
    expect(lu.message).toContain('votre profil');
  });

  test('accorde le singulier', () => {
    const lu = allerRetour(null, [{ date: '2026-07-01', poids: 66 }]);
    expect(lu.ok && lu.message).toContain('1 pesée.');
  });

  test('écarte les pesées illisibles sans perdre les bonnes', () => {
    const texte = JSON.stringify({
      v: 1,
      profil: null,
      pesees: [
        { date: '2026-07-01', poids: 66 },
        { date: '2026-02-31', poids: 65 },
        { date: '2026-07-08', poids: 900 },
        'pas un objet',
        { date: '2026-07-15', poids: 64.8 },
      ],
    });
    const lu = lireSauvegarde(texte);
    expect(lu.ok).toBe(true);
    if (!lu.ok) return;
    expect(lu.sauvegarde.pesees.map((p) => p.date)).toEqual(['2026-07-01', '2026-07-15']);
  });

  test('refuse un profil corrompu plutôt que d’en inventer un', () => {
    const texte = JSON.stringify({
      v: 1,
      profil: { ...PROFIL, sexe: 'autre chose' },
      pesees: PESEES,
    });
    const lu = lireSauvegarde(texte);
    // Les pesées, elles, restent restaurables : c'est tout l'intérêt de les juger séparément.
    expect(lu.ok).toBe(true);
    if (!lu.ok) return;
    expect(lu.sauvegarde.profil).toBeNull();
    expect(lu.sauvegarde.pesees).toHaveLength(3);
  });

  test('dit ce qui ne va pas, plutôt que « fichier invalide »', () => {
    expect(lireSauvegarde('').message).toContain('vide');
    expect(lireSauvegarde('bonjour').message).toContain('JSON');
    expect(lireSauvegarde('[1,2,3]').message).toContain('sauvegarde');
    expect(lireSauvegarde('{"pesees":[]}').message).toContain('version');
  });

  test('refuse un fichier venu d’une version future', () => {
    const lu = lireSauvegarde(JSON.stringify({ v: 99, profil: PROFIL, pesees: [] }));
    expect(lu.ok).toBe(false);
    expect(lu.message).toContain('plus récente');
  });

  test('refuse un fichier qui ne restaurerait rien', () => {
    const lu = lireSauvegarde(JSON.stringify({ v: 1, profil: null, pesees: [] }));
    expect(lu.ok).toBe(false);
    expect(lu.message).toContain('ni profil ni pesée');
  });
});

describe('les copies de secours', () => {
  test('sortent avec le fichier, sans gêner sa relecture', () => {
    const texte = construireSauvegarde(PROFIL, PESEES, '2026-08-15', [], ['{"v":2}']);
    expect(JSON.parse(texte).secours).toEqual(['{"v":2}']);
    expect(lireSauvegarde(texte).ok).toBe(true);
  });
});

describe('sauvegarderLeStockage', () => {
  test('rassemble tout ce qui est enregistré, sans passer par un écran', () => {
    const data = new Map([
      ['vitae.v1.profile', JSON.stringify(PROFIL)],
      ['vitae.v1.suivi', JSON.stringify({ v: 1, pesees: PESEES })],
      ['vitae.v1.lu', '["les-seances"]'],
      ['vitae.v1.favoris', '["chili"]'],
    ]);
    setProfileStore({
      getItem: (k) => data.get(k) ?? null,
      setItem: () => {},
      removeItem: () => {},
    });
    const relu = lireSauvegarde(sauvegarderLeStockage('2026-08-15'));
    expect(relu.ok).toBe(true);
    if (!relu.ok) return;
    expect(relu.sauvegarde).toEqual({
      profil: PROFIL,
      pesees: PESEES,
      lu: ['les-seances'],
      favoris: ['chili'],
    });
  });
});

describe('nomDeFichier', () => {
  test('porte la date, pour qu’un dossier de téléchargements reste lisible', () => {
    expect(nomDeFichier('2026-08-15')).toBe('metabolisme-de-base-2026-08-15.json');
  });
});

describe('ce que la restauration annonce', () => {
  const message = (texte: string) => {
    const relu = lireSauvegarde(texte);
    return relu.message;
  };

  test('les recettes gardées du fichier sont dites, puisqu’elles remplaceront celles d’ici', () => {
    expect(
      message(construireSauvegarde(PROFIL, PESEES, '2026-12-27', [], [], ['chili', 'dahl'])),
    ).toBe(`Prêt à restaurer : votre profil, ${PESEES.length} pesées et 2 recettes gardées.`);
    expect(message(construireSauvegarde(PROFIL, [], '2026-12-27', [], [], ['chili']))).toBe(
      'Prêt à restaurer : votre profil et 1 recette gardée.',
    );
  });

  test('un fichier sans recette gardée n’en parle pas', () => {
    expect(message(construireSauvegarde(PROFIL, [], '2026-12-27'))).toBe(
      'Prêt à restaurer : votre profil.',
    );
  });
});
