# Pièges

Ce qui a cassé une fois sans rien signaler, et la parade retenue. À lire avant de toucher au pré-rendu, aux polices ou au thème.

### Le balisage n'est pas donné, il se demande

`react-native-web` rend bien un balisage sémantique — `<main>`, `<nav>`, `<header>`, `<ul>`, `<a>`,
`<h1>` à `<h6>` — mais seulement quand un rôle le lui demande. Par défaut il rend des `<div>`, et
c'est un défaut silencieux : rien n'échoue, la page est identique à l'œil, et le HTML livré n'a
plus de structure. Trois pièges se sont refermés avant d'être vus.

- **Un `Pressable` qui appelle le routeur est un `<div>`.** L'accueil du site est sorti sans un
  seul `<a>` : ni clic milieu, ni adresse à copier, ni chemin qu'un moteur puisse suivre vers le
  reste du site. La navigation passe donc par `<Link asChild>` autour d'un `Pressable`
  `accessibilityRole="link"`, ou par la propriété `href` de `Button`, qui pose l'enveloppe
  elle-même.
- **`accessibilityRole="header"` rend un `<h1>`, toujours.** Sans `aria-level`, une page de recette
  sortait avec deux niveaux 1 et aucun niveau 2. Les titres passent par `Titre`, qui exige son
  rang, et par `TitreCarte` pour le titre d'une carte.
- **Le contenu principal doit se déclarer.** `Page` porte `role="main"`, l'en-tête `role="banner"`,
  la barre des sections `role="navigation"`, le catalogue `role="list"`.

La CI vérifie tout cela sur le fichier produit — un `<h1>` et un seul par page, un `<main>`, un
lien sortant sur l'accueil, une liste dans le catalogue.

### Les polices, et pourquoi elles ne se chargent pas de la même façon

**Une seule famille, la Bricolage Grotesque, en trois coupes** — 400 pour le texte, 600 pour les
libellés, 800 pour les titres et les chiffres. Ses chiffres ne sont pas à chasse constante par
défaut : là où des nombres s'alignent ou se mettent à jour, le style demande
`fontVariant: tabular-nums`.

`@expo-google-fonts` enregistre la famille **entière** dès qu'on importe une seule coupe : trente-six
fichiers et 7,7 Mo partaient dans l'export du site pour les coupes réellement affichées. Les paquets
sont donc passés en dépendances de développement à la racine — plus rien ne les importe — et
`tools/build-fonts.ts` prélève les trois fichiers utiles vers deux destinations, parce que les deux
plateformes ne chargent pas une police de la même façon :

| | Où | Quoi | Comment |
|---|---|---|---|
| Natif | `assets/polices/` | le TTF entier, 267 Ko — React Native ne lit pas le woff2 | `expo-font`, au démarrage, le splash tenant l'écran |
| Web | `public/polices/` | un woff2 réduit aux caractères employés, 70 Ko | `@font-face` dans le document, et deux préchargements |

La différence est loin d'être cosmétique. Chargées par `expo-font` comme en natif, les polices
n'étaient demandées qu'une fois les 2,7 Mo de JavaScript téléchargés **et exécutés**. Déclarées dans
le document, elles partent avec l'analyse du HTML : mesuré dans le navigateur, la police des titres
est arrivée en 2 ms, complète avant même la fin du téléchargement du paquet.

Deux coupes sont préchargées : le corps de texte, et la graisse des grands chiffres — qui est, dans
le bloc de réponse, le premier élément vu de chaque écran. La troisième ne porte que des libellés et
se charge à la découverte du texte qui l'emploie.

**Le sous-ensemble ne se devine pas.** Un caractère absent ne provoque aucune erreur : il s'affiche
en rectangle vide. Le sous-ensemble « latin » de Google Fonts, référence naturelle, ne contient ni
`≈`, ni `⅓`, ni `⅔` — que cette application affiche pourtant. Le jeu de caractères est donc **relevé
dans les sources** (`packages/core`, `packages/content`, les composants), augmenté de l'ASCII
imprimable et du supplément Latin-1 pour couvrir la saisie et les formats français. Ce qui reste à
surveiller : un caractère fabriqué à l'exécution et absent des sources sortirait en rectangle sur le
site, mais correctement en natif, qui garde la police entière.

Le nom des trois coupes est écrit à **quatre** endroits qu'aucun contrôle ne rapproche :
`tools/polices.ts` (les scripts), `apps/app/global.css` (une famille par graisse),
`src/lib/polices.ts` (le chargement natif) et `+html.tsx` (les `@font-face`). Une divergence fait
retomber l'interface sur la police système, sans erreur.

### Le thème a deux moitiés, qui doivent rester d'accord

Les variables CSS de `tokens.generated.css` peignent tout ce qui passe par une classe ; `usePalette`
sert les mêmes couleurs en JavaScript pour ce que le CSS ne peut pas peindre — dégradés, tracés SVG,
icônes. Les deux suivent `Uniwind.setTheme`, appelé au chargement de `ColorMode.tsx`, qui pose la
classe `light` ou `dark` sur `<html>` et rend le mode effectif à `useUniwind()`.

Elles ont divergé longtemps : tant que la préférence valait « système », rien ne posait la classe,
et tout premier visiteur d'un système en sombre voyait des fonds clairs avec des accents sombres. Le
défaut ne se lisait pas dans le code. Après avoir touché au thème, essayer les trois choix **et** le
retour à « système » depuis un choix explicite, avec un système clair puis sombre.
