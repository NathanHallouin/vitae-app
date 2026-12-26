/**
 * Les balises de tête d'une route — la version web, la seule qui écrive quelque chose.
 *
 * Elle ne remplit **plus** le HTML livré : depuis Expo Router 58, ce que `Head` rend n'existe que
 * dans le navigateur. Le fichier exporté tient ses balises du `generateMetadata` de chaque route,
 * par `lib/metadonnees.ts`, qui porte la liste jumelle de `balises.tsx`. Ce composant sert à la suite :
 * passer d'un écran à l'autre ne redemande aucun HTML, et c'est lui qui change alors le titre.
 *
 * Le JSON-LD fait exception. `Metadata` ne sait pas l'exprimer ; il est donc rendu ici, dans le
 * corps de page, où il est aussi valable que dans la tête — et présent, lui, dans le HTML livré.
 *
 * Le partage se faisait par un `if (Platform.OS !== 'web') return null` en tête de composant.
 * Cela marchait, et cela enfreignait la règle d'`AGENTS.md` : une différence de plateforme passe
 * par un fichier que Metro choisit. Le voici. Ce qu'on y gagne au-delà de la règle : `Head` et les
 * constantes du site ne sont plus embarqués dans le paquet natif, qui n'en fait rien.
 */

import { useIsFocused } from 'expo-router';
import Head from 'expo-router/head';
import { balises } from './balises';
import type { SeoProps } from './SeoProps';

/**
 * Confie à `Head` les balises que l'export a écrites.
 *
 * `Head` ne remplace que ce qu'il a lui-même posé, et le reconnaît à `data-rh`. Sans cette marque,
 * les balises du HTML livré restent à côté des siennes : chaque page en double dès l'hydratation,
 * puis — bien pire — la canonique de la **première** page visitée collée à toutes les suivantes.
 *
 * Au chargement du module et non dans un effet : `Head` compare dès son premier passage.
 */
if (typeof document !== 'undefined') {
  const posees = document.head.querySelectorAll(
    'meta[name="description"], meta[name="robots"], meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"]',
  );
  for (const balise of posees) balise.setAttribute('data-rh', 'true');
}

export default function Seo({ title, description, canonical, image, jsonLd, noindex }: SeoProps) {
  // La pile garde les écrans montés : sans ce test, le document accumulerait une fiche de données
  // par recette ouverte. `Head` fait le même tri pour ses balises.
  const enVue = useIsFocused();

  return (
    <>
      <Head>{balises({ title, description, canonical, image, noindex })}</Head>
      {jsonLd && enVue ? (
        <script
          type="application/ld+json"
          // `<` est échappé, parce que `JSON.stringify` ne protège pas d'une injection de balise par
          // le contenu — un titre de recette contenant `</script>` refermerait le bloc.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      ) : null}
    </>
  );
}
