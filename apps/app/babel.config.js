// Rien pour les classes : Uniwind se branche dans `metro.config.js`, en remplaçant les composants de
// React Native par des versions qui lisent `className`. Le préréglage Expo ajoute seul le greffon de
// `react-native-worklets` dès que Reanimated est installé — l'ajouter ici une seconde fois ferait
// échouer la compilation.
module.exports = (api) => {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
  };
};
