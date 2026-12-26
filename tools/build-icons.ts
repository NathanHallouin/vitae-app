/**
 * Fabrique les images que réclament les magasins, depuis un seul tracé.
 *
 * Quatre fichiers, quatre contraintes différentes, et aucune n'admet d'approximation :
 *
 * — `icon.png` (1024²) est l'icône iOS. Elle doit être opaque et sans coin arrondi : c'est le
 *   système qui masque, et une icône déjà arrondie ressort avec un liseré.
 * — `adaptive-icon.png` (1024²) est le calque avant d'Android. Le système en rogne jusqu'à un
 *   cercle inscrit ; le dessin tient donc dans les deux tiers centraux, le reste étant du vide.
 * — `splash-icon.png` (512²) est posée au centre de l'écran de démarrage, sur fond transparent.
 * — `favicon.png` (48²) est celle du site.
 *
 * Trois autres partent dans `public/`, pour le site installé depuis le navigateur :
 *
 * — `icone-192.png` et `icone-512.png`, référencées par le manifeste. Deux tailles parce que les
 *   systèmes n'utilisent pas la même selon l'endroit — la petite pour une liste, la grande pour
 *   l'écran d'accueil et l'écran de démarrage qu'Android en dérive.
 * — `icone-maskable-512.png` est la même, mais dessinée plus petite dans son carré. Android rogne
 *   les icônes à la forme du thème du téléphone : sans cette marge, la flamme sort amputée. C'est
 *   la contrainte du calque adaptatif, à laquelle le web est soumis de la même façon.
 * — `apple-touch-icon.png` (180²), qu'iOS lit à la place du manifeste quand on ajoute une page à
 *   l'écran d'accueil. Sans elle, Safari pose une capture de la page.
 *
 * Le tracé est la flamme du jeu d'icônes, la même qu'à l'écran : l'application, le site et
 * l'icône du téléphone montrent le même signe.
 *
 * `bun run icons`
 */

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIGHT } from '@vitae/core/tokens';
import sharp from 'sharp';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(RACINE, 'apps/app/assets');
// Recopié tel quel à la racine du site par l'export : c'est ce qui donne des adresses stables,
// que le manifeste peut citer sans connaître le hachage des ressources.
const PUBLIC = path.join(RACINE, 'apps/app/public');

/** Le tracé de l'icône `flamme`, sur sa grille de 24 px. */
const FLAMME =
  'M12 3c2.8 3.2 4.8 5.6 4.8 8.6a4.8 4.8 0 0 1-9.6 0c0-1.7.8-3 1.8-4 .2 1.3.9 2 1.7 2 1.1 0 1.6-.9 1.6-2.2 0-1.5-.5-2.9-.3-4.4Z';

/**
 * L'encombrement réel du tracé, épaisseur de trait comprise.
 *
 * La flamme n'occupe pas sa grille : elle est haute, étroite, et posée dans le tiers supérieur.
 * Centrer la grille plutôt que le dessin laisserait un vide sous la flamme — flagrant sur une
 * icône d'application, où l'œil compare au reste de l'écran d'accueil.
 */
const TRACE = { x: 6.4, y: 2.2, largeur: 11.2, hauteur: 15 };

/**
 * Le dessin, en SVG : un soleil tomate, et la flamme dedans.
 *
 * Le disque est le signe de l'identité « Solaire » — celui qui déborde du coin de chaque écran. La
 * flamme reste parce qu'elle dit de quoi parle l'application, et qu'elle est le même tracé que dans
 * l'interface.
 *
 * `echelle` dit quelle part du carré occupe le disque : large pour iOS, réduite pour Android dont
 * le système rogne les bords. `fond` absent : l'image reste transparente autour du disque.
 * `disque` absent : la flamme seule, d'une seule couleur — ce qu'Android exige d'une icône de
 * notification, dont il ne garde que la silhouette.
 */
function svg({
  taille,
  echelle,
  fond,
  disque = true,
}: {
  taille: number;
  echelle: number;
  fond: string | null;
  disque?: boolean;
}): Buffer {
  const rayon = (taille * echelle) / 2;
  // La flamme tient dans le disque avec de l'air autour : 58 % de son diamètre.
  const facteur = (rayon * 2 * (disque ? 0.58 : 1)) / Math.max(TRACE.largeur, TRACE.hauteur);
  const dx = taille / 2 - (TRACE.x + TRACE.largeur / 2) * facteur;
  const dy = taille / 2 - (TRACE.y + TRACE.hauteur / 2) * facteur;
  const trait = disque ? LIGHT.bg : '#ffffff';

  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="0 0 ${taille} ${taille}">
  ${fond ? `<rect width="${taille}" height="${taille}" fill="${fond}"/>` : ''}
  ${disque ? `<circle cx="${taille / 2}" cy="${taille / 2}" r="${rayon}" fill="${LIGHT.tomate}"/>` : ''}
  <g transform="translate(${dx.toFixed(2)} ${dy.toFixed(2)}) scale(${facteur.toFixed(4)})">
    <path d="${FLAMME}" fill="none" stroke="${trait}" stroke-width="1.8"
          stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`,
    'utf8',
  );
}

const IMAGES = [
  // Opaque et pleine : iOS masque lui-même les coins.
  { nom: 'icon.png', taille: 1024, echelle: 0.66, fond: LIGHT.bloc, dossier: ASSETS },
  // Le calque avant d'Android : le dessin reste dans la zone sûre, le fond vient d'`app.config.js`.
  { nom: 'adaptive-icon.png', taille: 1024, echelle: 0.44, fond: null, dossier: ASSETS },
  // La silhouette que la barre d'état d'Android affiche pour un rappel.
  {
    nom: 'notification-icon.png',
    taille: 256,
    echelle: 0.8,
    fond: null,
    disque: false,
    dossier: ASSETS,
  },
  // Posée au centre de l'écran de démarrage, dont le fond est déjà celui du thème : transparente.
  { nom: 'splash-icon.png', taille: 512, echelle: 0.9, fond: null, dossier: ASSETS },
  { nom: 'favicon.png', taille: 48, echelle: 0.92, fond: null, dossier: ASSETS },

  // Le site installé : mêmes règles, autre porte d'entrée.
  { nom: 'icone-192.png', taille: 192, echelle: 0.66, fond: LIGHT.bloc, dossier: PUBLIC },
  { nom: 'icone-512.png', taille: 512, echelle: 0.66, fond: LIGHT.bloc, dossier: PUBLIC },
  // `maskable` : Android rogne jusqu'à la forme du thème, le dessin tient donc dans le cercle
  // inscrit — la même échelle que le calque adaptatif, pour la même raison.
  { nom: 'icone-maskable-512.png', taille: 512, echelle: 0.44, fond: LIGHT.bloc, dossier: PUBLIC },
  { nom: 'apple-touch-icon.png', taille: 180, echelle: 0.66, fond: LIGHT.bloc, dossier: PUBLIC },
];

await mkdir(ASSETS, { recursive: true });
await mkdir(PUBLIC, { recursive: true });

for (const image of IMAGES) {
  const png = await sharp(svg(image)).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(path.join(image.dossier, image.nom), png);
  console.log(`${image.nom} · ${image.taille}px → ${path.relative(RACINE, image.dossier)}`);
}
