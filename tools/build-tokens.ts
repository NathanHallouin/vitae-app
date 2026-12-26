/**
 * Écrit ce que Tailwind doit savoir des jetons, depuis `@vitae/core/tokens`.
 *
 * Tailwind lit sa configuration dans une feuille de style et ne sait pas lire un module TypeScript.
 * Générer plutôt que recopier garde une source unique : le code natif et la feuille de style lisent
 * les mêmes valeurs. C'est né d'un défaut : l'échelle typographique était **recopiée à la main**, si
 * bien que `FONT_SIZES` n'était importé par personne et que la vraie source était la copie.
 *
 * `apps/app/src/theme/tokens.generated.css` porte deux choses, de deux natures :
 *
 * — l'échelle typographique et les rayons, figés à la compilation ;
 * — les deux palettes, en variables CSS que le thème redéfinit à l'exécution.
 *
 * `bun run tokens`
 */

import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS_VARIABLES, DARK, FONT_SIZES, LIGHT, type Palette, RADII } from '@vitae/core/tokens';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const AVERTISSEMENT = [
  '/* Fichier généré par `bun run tokens`. Ne pas modifier à la main :',
  '   la source est `packages/core/src/tokens.ts`. */',
].join('\n');

function bloc(palette: Palette, indent = '  '): string {
  return (Object.keys(CSS_VARIABLES) as Array<keyof Palette>)
    .map((cle) => `${indent}${CSS_VARIABLES[cle]}: ${palette[cle]};`)
    .join('\n');
}

/**
 * L'échelle typographique et les rayons.
 *
 * `--text-*: initial` efface les tailles de Tailwind avant de poser les nôtres. Ce n'est pas du
 * ménage : les siennes portent chacune un interligne, qui resterait attaché à `text-base` alors que
 * la taille, elle, serait remplacée. Et une classe `text-xl` hors échelle ne produit plus rien, au
 * lieu de produire une taille que personne n'a choisie.
 *
 * `RADII.gauge` est volontairement absent : ce n'est pas un rayon de coin mais l'épaisseur de l'arc
 * du cadran, lue par `Cadran.tsx` seul. L'ajouter créerait une classe `rounded-gauge` de 22 px qui ne
 * veut rien dire, et que quelqu'un finirait par employer.
 */
function echelle(): string {
  const px = (prefixe: string, table: Record<string, number>) =>
    Object.entries(table).map(([cle, valeur]) => `  --${prefixe}-${cle}: ${valeur}px;`);

  return [
    '@theme {',
    '  --text-*: initial;',
    ...px('text', FONT_SIZES),
    ...px('radius', { card: RADII.card, control: RADII.control }),
    '}',
  ].join('\n');
}

/**
 * Les deux palettes.
 *
 * `@variant light` et `@variant dark` sont la forme qu'Uniwind sait lire, sur le site comme en natif.
 * Un `.dark:root` écrit à la main marcherait dans un navigateur et ne donnerait rien sur téléphone —
 * le thème sombre en avait disparu une fois, pour une raison voisine et sans la moindre erreur.
 * `bun run verifie:theme` compile la feuille pour Android et compte les valeurs.
 */
function palettes(): string {
  return [
    '@layer theme {',
    '  :root {',
    '    @variant light {',
    bloc(LIGHT, '      '),
    '    }',
    '',
    '    @variant dark {',
    bloc(DARK, '      '),
    '    }',
    '  }',
    '}',
  ].join('\n');
}

const cible = path.join(RACINE, 'apps/app/src/theme/tokens.generated.css');
await writeFile(cible, [AVERTISSEMENT, '', echelle(), '', palettes(), ''].join('\n'), 'utf8');
console.log(`écrit → ${path.relative(process.cwd(), cible)}`);
