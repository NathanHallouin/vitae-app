// @ts-check

/**
 * Configuration de l'application, pour les trois plateformes.
 *
 * Tout est ici, et nulle part ailleurs. Deux `app.json` traînaient à côté — l'un à la racine du
 * dépôt, l'autre dans ce dossier — écrits automatiquement par `expo install` au fil des ajouts de
 * modules. Expo fusionne les deux avec ce fichier, si bien qu'un greffon pouvait être actif sans
 * figurer ici : c'est le genre d'écart qu'on ne découvre qu'au premier build cassé.
 *
 * Deux choses méritent d'être dites, parce qu'elles se paient cher si on les découvre à la
 * soumission :
 *
 * — `version` est la version lisible par l'utilisateur, commune aux deux magasins. Les numéros de
 *   build, eux, sont gérés par EAS (`appVersionSource: 'remote'`), qui les incrémente à chaque
 *   envoi. Les tenir à la main garantit un rejet le jour où l'on oublie.
 * — Les permissions sont réduites au strict nécessaire, et c'est un choix d'architecture : tout est
 *   calculé sur l'appareil, rien n'est envoyé nulle part. Voir `blockedPermissions` plus bas pour
 *   le détail de ce qui est refusé et pourquoi. C'est ce qui permet de déclarer « aucune donnée
 *   collectée » chez Apple comme chez Google, la déclaration la plus simple à défendre.
 *
 * **En JavaScript, et c'est voulu.** Pour lire un `app.config.ts`, Expo appelle TypeScript, dont la
 * version 7 passe par une interface de Node que Bun n'offre pas : l'export échoue avant d'avoir
 * commencé. `@ts-check` et le type ci-dessous gardent la même vérification, sans cette dépendance.
 */

const VERSION = '1.0.1';

/**
 * Le numéro de build d'Android, déduit de la version : 1.2.3 donne 10203.
 *
 * Android refuse d'installer par-dessus une application un paquet dont le numéro n'est pas
 * strictement plus grand. Pour les magasins, EAS tient ce numéro de son côté et écrase celui-ci.
 * Pour l'APK publié sur GitHub (`.github/workflows/release.yml`), personne ne le tient : le déduire
 * de `VERSION` fait qu'une version qui monte donne toujours un paquet installable, sans second
 * nombre à penser à changer. La contrepartie : mineure et correctif ne dépassent pas 99.
 */
const [MAJEURE = 0, MINEURE = 0, CORRECTIF = 0] = VERSION.split('.').map(Number);
const NUMERO_DE_BUILD = MAJEURE * 10000 + MINEURE * 100 + CORRECTIF;
const BUNDLE = 'fr.metabolismedebase.app';

/** @type {import('expo/config').ExpoConfig} */
const config = {
  name: 'Métabolisme de base',
  slug: 'vitae-app',
  scheme: 'vitae',
  version: VERSION,
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  primaryColor: '#1f3d2b',
  // Le français est la seule langue de l'interface : l'annoncer évite qu'iOS ne présente la fiche
  // comme une application anglaise mal traduite.
  locales: {},
  assetBundlePatterns: ['**/*'],

  ios: {
    bundleIdentifier: BUNDLE,
    supportsTablet: true,
    // Rien à chiffrer, rien à transmettre : évite le questionnaire de conformité à chaque envoi.
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      CFBundleDisplayName: 'Métabolisme',
      CFBundleLocalizations: ['fr'],
      CFBundleDevelopmentRegion: 'fr',
    },
  },

  android: {
    package: BUNDLE,
    versionCode: NUMERO_DE_BUILD,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#1f3d2b',
    },
    // Liste vide et non absente : Expo n'ajoute alors aucune permission facultative.
    permissions: [],
    /**
     * Ce que les modules embarqués déclarent d'office, et dont l'application ne se sert pas.
     *
     * Il n'en reste que trois dans le manifeste assemblé. `INTERNET`, qui servait à ouvrir
     * une recette sur un site de cuisine et n'a plus d'usage depuis que toutes les propositions sont
     * des recettes de l'application — la retirer reste à essayer sur un appareil. Puis
     * `POST_NOTIFICATIONS` et `RECEIVE_BOOT_COMPLETED`, que `expo-notifications` apporte par son
     * propre manifeste : la première est exigée par Android 13 et au-delà pour afficher un rappel,
     * la seconde pour que les rappels survivent à un redémarrage du téléphone. Aucune n'est classée
     * sensible par Google.
     *
     * Les autres se retirent, et ce n'est pas cosmétique : « Afficher par-dessus d'autres
     * applications » et l'accès au stockage sont des permissions sensibles qu'il faudrait
     * justifier auprès de Google, pour des fonctions que l'application n'a pas.
     *
     * `VIBRATE` est refusée sciemment, alors même que les notifications pourraient s'en servir :
     * quatorze vibrations par jour se désinstallent le jour même. Le rappel est une invitation,
     * pas une alarme.
     *
     * Les rappels sont des notifications *locales* : programmées sur l'appareil, sans jeton
     * d'envoi et sans serveur. La déclaration « aucune donnée collectée » reste donc exacte.
     */
    blockedPermissions: [
      'android.permission.CAMERA',
      'android.permission.RECORD_AUDIO',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.VIBRATE',
    ],
  },

  plugins: [
    [
      'expo-router',
      {
        // La navigation ne fait aucun aller-retour réseau : les liens profonds pointent vers le
        // site, qui sert de version consultable sans installation.
        origin: 'https://metabolisme-de-base.fr',
        // Un seul paquet JavaScript, et non un par route. Expo Router 58 découpe par défaut sur le
        // web ; ici ce serait perdre sur les deux tableaux : la navigation attendrait le réseau, et
        // le hors-ligne ne tiendrait plus, le service worker ne précachant que le paquet d'entrée.
        asyncRoutes: { web: false },
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 160,
        resizeMode: 'contain',
        backgroundColor: '#fbf3e4',
        dark: { backgroundColor: '#111812' },
      },
    ],
    [
      'expo-notifications',
      {
        // L'icône de notification d'Android doit être monochrome sur fond transparent : le système
        // n'en garde que la silhouette. Le calque avant de l'icône adaptative porte un disque
        // plein, dont la silhouette serait un rond muet — d'où une image à part, la flamme seule.
        icon: './assets/notification-icon.png',
        color: '#1f3d2b',
        // Ni son ni vibration : voir `blockedPermissions` ci-dessus.
        sounds: [],
      },
    ],
    'expo-font',
    'expo-status-bar',
    // Le sélecteur de date natif de l'écran du profil. Le greffon est indispensable : sans lui, le
    // module n'est pas lié au projet natif et l'écran plante à l'ouverture du sélecteur.
    '@react-native-community/datetimepicker',
  ],

  /**
   * Le site est produit par la même base de code, en pré-rendu.
   *
   * `output: 'static'` écrit un fichier HTML par route au moment de l'export — y compris une page
   * par recette, grâce au `generateStaticParams` de `app/recettes/[slug].tsx`. C'est ce qui permet
   * à un moteur de recherche de lire le contenu et les données structurées sans exécuter la
   * moindre ligne de JavaScript.
   */
  web: {
    bundler: 'metro',
    output: 'static',
    favicon: './assets/favicon.png',
    lang: 'fr',
    themeColor: '#fbf3e4',
    name: 'Métabolisme de base',
    shortName: 'Métabolisme',
    description:
      'Calculez ce que votre corps dépense au repos et dans la journée, votre IMC, et combien manger selon votre objectif. Sans compte à créer.',
  },

  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },

  extra: {
    eas: {
      // Renseigné par `eas init` au premier build ; laissé vide, EAS le remplit lui-même.
      projectId: process.env.EAS_PROJECT_ID,
    },
  },
};

export default config;
