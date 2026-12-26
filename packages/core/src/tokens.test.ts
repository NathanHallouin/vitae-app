import { describe, expect, test } from 'bun:test';
import { contraste, DARK, FONT_SIZES, LIGHT, type Palette } from './tokens';

/**
 * Chaque couple texte / fond réellement employé à l'écran, mesuré.
 *
 * La liste est tenue à la main, et c'est sa limite : une couleur posée sur un fond qui n'y figure
 * pas n'est vérifiée par personne. Ajouter le couple ici fait partie d'ajouter la couleur.
 */
const COUPLES: Array<[keyof Palette, keyof Palette]> = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'surface2'],
  ['muted', 'bg'],
  ['muted', 'surface'],
  ['muted', 'surface2'],
  ['muted2', 'bg'],
  ['muted2', 'surface'],
  ['muted2', 'surface2'],
  ['faint', 'bg'],
  ['faint', 'surface'],
  ['faint', 'surface2'],
  ['primaryInk', 'bg'],
  ['primaryInk', 'surface'],
  ['primaryInk', 'surface2'],
  ['onPrimary', 'primary'],
  ['onPrimary', 'primaryDark'],
  ['lien', 'bg'],
  ['lien', 'surface'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['surBloc', 'bloc'],
  ['surBlocDoux', 'bloc'],
  ['surTomate', 'tomate'],
  ['surSoleil', 'soleil'],
  ['surSauge', 'sauge'],
  ['warnInk', 'warnBg'],
  ['errorInk', 'errorBg'],
  ['macroProt', 'surface'],
  ['macroFat', 'surface'],
  ['macroCarb', 'surface'],
];

describe('contraste', () => {
  test('noir sur blanc vaut 21, une couleur sur elle-même vaut 1', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contraste('#3a3a3a', '#3a3a3a')).toBeCloseTo(1, 5);
  });

  test('l’ordre des deux couleurs ne change rien', () => {
    expect(contraste('#1f3d2b', '#fbf3e4')).toBeCloseTo(contraste('#fbf3e4', '#1f3d2b'), 10);
  });
});

for (const [nom, palette] of [
  ['claire', LIGHT],
  ['sombre', DARK],
] as const) {
  describe(`palette ${nom}`, () => {
    for (const [texte, fond] of COUPLES) {
      test(`${texte} sur ${fond} tient le seuil AA`, () => {
        expect(contraste(palette[texte], palette[fond])).toBeGreaterThanOrEqual(4.5);
      });
    }

    test('une jauge se distingue de son fond', () => {
      expect(contraste(palette.primaryInk, palette.gaugeTrack)).toBeGreaterThanOrEqual(3);
    });
  });
}

describe('échelle typographique', () => {
  test('aucun corps sous 12, et le champ de saisie reste à 16', () => {
    expect(Math.min(...Object.values(FONT_SIZES))).toBeGreaterThanOrEqual(12);
    // En dessous de 16, Safari iOS zoome à la mise au point d'un champ.
    expect(FONT_SIZES.input).toBe(16);
  });
});
