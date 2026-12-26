import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';
import { balises } from '@/components/layout/balises';
import { CHEMIN_INTROUVABLE, SEO_INTROUVABLE } from '@/lib/introuvable';

/**
 * Le document HTML qui enveloppe chaque page exportée.
 *
 * Il n'existe que sur le web et n'est rendu qu'à la compilation : rien ici n'est réévalué dans le
 * navigateur. C'est l'équivalent du `RootLayout` de Next, réduit à ce que React Native ne sait pas
 * exprimer — la langue du document, la fenêtre d'affichage, et le fond de page.
 *
 * Expo Router n'injecte plus rien de lui-même : `headNodes` porte les métadonnées de la route et la
 * feuille de style, `bodyNodes` le paquet JavaScript. Les oublier livre une page nue et inerte, sans
 * que l'export ne s'en plaigne.
 *
 * `className="light"` est le thème du pré-rendu, qui ne sait rien du visiteur : sans classe à la
 * racine, la feuille suivrait le réglage du système pendant que les tracés SVG, écrits en clair dans
 * le HTML, ne suivraient pas. `ColorMode.tsx` pose la bonne classe dès que le script s'exécute.
 */
export default function Root({ children, pathname }: { children: ReactNode; pathname: string }) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();

  return (
    <html {...htmlAttributes} lang="fr" className="light">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        {/* `viewport-fit=cover` fait passer le contenu sous l'encoche, que les marges de sécurité
            dégagent ensuite ; sans lui, on garderait deux bandes blanches sur iPhone. */}
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />
        <meta name="theme-color" content="#fbf3e4" />

        {/* Le site est installable : rien n'y est chargé depuis un serveur, il n'a donc aucune
            raison de rester un onglet. Le manifeste et l'icône sont engendrés par
            `tools/build-seo.ts` et `tools/build-icons.ts` depuis `app.config.js`.

            iOS ignore le manifeste : c'est `apple-touch-icon` qu'il lit quand on ajoute la page à
            l'écran d'accueil, et sans elle Safari y pose une capture de la page. */}
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

        {/* Le service worker, engendré après l'export par `tools/build-sw.ts`.
            Enregistré après `load` : le faire plus tôt met sa propre installation en concurrence
            avec le chargement de la page, et c'est la page qui doit gagner. */}
        <script dangerouslySetInnerHTML={{ __html: SERVICE_WORKER }} />

        {/* Réinitialise le défilement du corps de page : sans cela, les `ScrollView` de
            react-native-web défilent à l'intérieur d'une page qui ne défile pas. */}
        <ScrollViewStyleReset />

        {/* Les deux coupes qui portent la première image de la page : le corps de texte, et la
            graisse des grands chiffres — qui est ici le premier élément vu de chaque écran, dans
            le bloc de réponse. Préchargées, elles partent dès l'analyse du HTML — en parallèle du
            paquet JavaScript, et non après son exécution.

            Ces deux-là seulement. La 600 ne porte que des libellés et se charge à la découverte du
            texte qui l'emploie, ce qui est le bon moment.

            `crossOrigin` est exigé même pour une police du même domaine — elles sont toujours
            demandées en mode CORS, et sans lui le navigateur les téléchargerait deux fois. */}
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href="/polices/BricolageGrotesque_400Regular.woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href="/polices/BricolageGrotesque_800ExtraBold.woff2"
          crossOrigin="anonymous"
        />

        {/* Le fond est posé ici, hors de React : entre le premier octet de HTML et l'hydratation,
            le navigateur peindrait sinon du blanc — ce qui saute aux yeux en thème sombre. */}
        <style dangerouslySetInnerHTML={{ __html: `${POLICES}${FOND}` }} />
        {headNodes}
        {/* La seule page dont l'export ne résout pas les métadonnées : voir `lib/introuvable.ts`. */}
        {pathname === CHEMIN_INTROUVABLE ? balises(SEO_INTROUVABLE) : null}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

/**
 * Les polices, déclarées dans le document plutôt que chargées par JavaScript.
 *
 * C'est la contrepartie web de `src/lib/polices.ts` : en natif `expo-font` les charge au démarrage,
 * ici le navigateur les demande en analysant le HTML — donc en parallèle du paquet, et non après
 * lui. Les fichiers sont réduits aux caractères employés et convertis en woff2 par
 * `tools/build-fonts.ts` — 254 Ko de TTF deviennent 43 Ko. Ajouter une coupe suppose de la
 * déclarer aux trois endroits, celui-ci compris.
 *
 * Une famille par graisse, et `font-weight: 400` partout : c'est la règle de `global.css`,
 * et elle vaut ici aussi. Déclarer une graisse que le style ne demande jamais inviterait le
 * navigateur à en synthétiser une, exactement ce que ce découpage cherche à éviter.
 *
 * `font-display: swap` : le texte s'affiche tout de suite en police système et se remplace à
 * l'arrivée. L'alternative — un texte invisible pendant le chargement — est bien pire sur une
 * page dont tout l'intérêt est d'être lue.
 *
 * Les trois servent, et cela n'a pas toujours été vrai : le texte courant ne portait aucune classe
 * `font-*` et retombait sur la pile système du navigateur, si bien que les deux tiers des textes de
 * l'application sortaient en Segoe UI ou en Roboto pendant que les libellés étaient dans la police
 * du projet. Le défaut ne se voyait pas au premier coup d'œil et rien ne pouvait le signaler — d'où
 * la vérification en navigateur, qui reste le seul moyen de l'attraper. Une seule famille en jeu le
 * rend plus facile à attraper, pas impossible.
 */
const POLICES = [
  'BricolageGrotesque_400Regular',
  'BricolageGrotesque_600SemiBold',
  'BricolageGrotesque_800ExtraBold',
]
  .map(
    (coupe) => `
@font-face {
  font-family: '${coupe}';
  src: url('/polices/${coupe}.woff2') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}`,
  )
  .join('');

const FOND = `
body { background-color: #fbf3e4; }
@media (prefers-color-scheme: dark) {
  body { background-color: #111812; }
}
`;

/**
 * L'enregistrement du service worker.
 *
 * `sw.js` n'existe qu'après l'export : ce script n'y fait donc référence que par son adresse, et
 * un échec ne coûte rien — l'application fonctionne sans, le hors-ligne en moins.
 */
const SERVICE_WORKER = `
if ('serviceWorker' in navigator) {
  addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
  });
}
`;
