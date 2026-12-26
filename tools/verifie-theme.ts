/**
 * Le thème sombre survit-il à la compilation pour le natif ?
 *
 * ## Le défaut que ce script empêche de revenir
 *
 * Les variables sombres ont été **absentes du paquet Android**. Pas fausses, pas mal appliquées :
 * absentes. Toutes les variables du thème n'avaient que leur valeur claire, et la bascule de thème
 * du profil ne pouvait donc rien changer sur téléphone. L'outil d'alors, NativeWind, ne
 * reconnaissait pas le sélecteur sombre à l'endroit où il était écrit, et jetait le bloc en silence.
 *
 * **Rien ne pouvait le voir.** Le site, lui, marchait : un navigateur applique le CSS tel quel,
 * alors que le téléphone reçoit une traduction. Le typage, les tests, l'export web : tout était
 * vert. Uniwind a remplacé NativeWind, mais il traduit lui aussi, donc la question reste entière.
 *
 * ## Ce qu'il fait
 *
 * Il passe `global.css` dans le transformateur de Metro, avec la vraie configuration de
 * l'application, puis exécute le module obtenu devant un faux Uniwind qui se contente de noter ce
 * qu'on lui donne. C'est exactement ce que l'application reçoit à son démarrage. Il vérifie ensuite
 * que **chaque** variable déclarée dans `tokens.ts` porte ses deux valeurs, et les bonnes.
 *
 * `bun run verifie:theme`
 */

import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CSS_VARIABLES, DARK, LIGHT, type Palette } from '@vitae/core/tokens';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../apps/app');
const FEUILLE = 'global.css';

// Uniwind cherche la feuille depuis le dossier courant, comme Metro lancé dans `apps/app`.
process.chdir(APP);

type Table = Record<string, (variables: unknown) => unknown>;
interface Feuille {
  scopedVars: Record<string, Table>;
}

const requis = createRequire(path.join(APP, 'package.json'));
const { transformer, transformerPath } = requis('./metro.config.js');
const { transform } = requis(transformerPath);

const sortie = await transform(transformer, APP, FEUILLE, await readFile(FEUILLE), {
  dev: false,
  hot: false,
  minify: false,
  platform: 'android',
  type: 'module',
  inlineRequires: false,
  unstable_transformProfile: 'default',
  customTransformOptions: {},
});

/** Exécute le module compilé, et rend ce qu'il transmet à Uniwind. */
function recevoir(code: string): Feuille | null {
  let feuille: Feuille | null = null;
  const uniwind = {
    Uniwind: {
      __reinit: (fabrique: (rt: unknown) => Feuille) => {
        feuille = fabrique({});
      },
    },
  };
  const definir = (module: (...arguments_: unknown[]) => void) => {
    const charger = () => uniwind;
    module(globalThis, charger, charger, charger, { exports: {} }, {}, [0]);
  };
  new Function('__d', code)(definir);
  return feuille;
}

const feuille = recevoir(sortie.output[0].data.code);
const fautes: string[] = [];

/** Les deux écritures d'une couleur se valent : le compilateur réécrit `rgba()` en hexadécimal. */
function normale(couleur: unknown): string {
  const [r, v, b, a = 1] = Bun.color(String(couleur), '[rgba]') ?? [];
  return r === undefined ? `illisible (${couleur})` : [r, v, b, Math.round(a * 100)].join();
}

const themes: Array<[string, string, Palette]> = [
  ['claire', '__uniwind-theme-light', LIGHT],
  ['sombre', '__uniwind-theme-dark', DARK],
];
const cles = Object.keys(CSS_VARIABLES) as Array<keyof Palette>;

for (const [nom, portee, palette] of themes) {
  const table = feuille?.scopedVars[portee] ?? {};
  for (const cle of cles) {
    const variable = CSS_VARIABLES[cle];
    const recue = table[variable]?.({});
    if (recue === undefined) fautes.push(`${variable} : pas de valeur ${nom}`);
    else if (normale(recue) !== normale(palette[cle])) {
      fautes.push(`${variable} : valeur ${nom} ${recue}, attendu ${palette[cle]}`);
    }
  }
}

if (fautes.length > 0) {
  console.error(`Le thème ne survit pas à la compilation native — ${fautes.length} faute(s) :\n`);
  for (const f of fautes.slice(0, 12)) console.error(`  ${f}`);
  if (fautes.length > 12) console.error(`  … et ${fautes.length - 12} autre(s)`);
  process.exit(1);
}

console.log(`thème natif vérifié · ${cles.length} variables, chacune avec ses deux valeurs`);
