// Metro dans un monorepo, plus la compilation des classes par Uniwind.
//
// Sans `watchFolders`, une modification de `packages/core` ne déclenche aucun rechargement à chaud :
// Metro ne surveille que le dossier du projet. Sans `nodeModulesPaths`, il ne trouve pas les
// dépendances remontées à la racine par l'installation à plat.

const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];
// La remontée de dossier en dossier trouverait des copies de React hors du monorepo. Deux React
// dans un même paquet, c'est l'écran blanc au démarrage, sans message utile.
config.resolver.disableHierarchicalLookup = true;

// `rem: 14` : l'unité de Tailwind, en natif seulement. Uniwind compte 16, comme un navigateur ; toute
// la mise en page native a été réglée avec 14, la valeur de NativeWind. Sans cette ligne, chaque
// marge et chaque écart grandit d'un septième sur téléphone, et rien ne le signale. Le site, lui,
// reste à 16.
module.exports = withUniwindConfig(config, {
  cssEntryFile: './global.css',
  polyfills: { rem: 14 },
});
