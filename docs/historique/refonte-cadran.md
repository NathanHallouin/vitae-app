# Ce que le README disait de l'interface avant la refonte « Solaire »

Sections retirées de la documentation courante le 26 décembre 2026 : elles décrivent une interface qui n'existe plus (le cadran, les deux niveaux de navigation, les sous-onglets de « Bouger », l'écran d'ouverture variable). Elles sont gardées ici telles quelles, pour les raisons qu'elles donnent — plusieurs décisions de la refonte y répondent point par point. L'état courant est dans [design.md](../design.md).

## Ce qui n'est plus ici

Trois sections décrivaient le prototype d'origine : le détail des écrans au pixel près, un modèle
d'état à trois vues (`screen: "home" | "input" | "result"`), et une palette Material bleue en
Roboto avec ses ombres. Rien de tout cela n'a survécu au portage — l'application a des routes et
non un état d'écran, et sa palette est gris-violet et indigo, sans ombre, en Space Grotesk.

La refonte « Cadran » a effacé une deuxième couche : le crème et le bleu profond, la Fraunces des
titres et l'Inter du texte, et le bandeau en dégradé qui portait la réponse de chaque écran. Ce
qu'ils sont devenus est décrit plus bas, dans « Le système visuel ».

Ce qui les remplace, et qui fait autorité :

- **les jetons** — couleurs, typographie, rayons, durées : `packages/core/src/tokens.ts` ;
- **le système visuel et le mouvement** : la section « Architecture » ci-dessous ;
- **les écrans** : `apps/app/app/`, une route par fichier ;
- **l'état** : `packages/core/src/state.ts` pour la saisie, `ProfileProvider` pour le profil.

Les formules ci-dessus, elles, n'ont pas bougé et restent la référence du métier.

---

### La navigation : quatre sections, deux niveaux, rien dans l'en-tête

L'application a sept destinations, ce qui est trop pour une barre du bas. La première réponse a été
« les cinq plus utilisées en bas, les deux autres dans l'en-tête ». C'était une erreur, et elle se
voyait : sur un téléphone, le haut de l'écran est hors de portée du pouce, et il avait fini par
porter deux liens, une roue dentée et une bascule de thème — quatre commandes qui rétrécissaient la
marque jusqu'à la tronquer.

La bonne coupe n'est pas « les plus fréquentes, puis le reste », mais **quatre intentions** :

| Section | La question à laquelle elle répond |
|---|---|
| Mes chiffres | qu'est-ce que mon corps dépense, et qu'est-ce que j'en fais |
| Recettes | qu'est-ce que je cuisine |
| Comprendre | pourquoi ces chiffres-là |
| Profil | mes informations, et les réglages |

Les quatre écrans de résultats **ne sont pas quatre destinations** : ils partagent un profil et une
chaîne de lecture, et ils étaient déjà présentés ensemble sur grand écran par `ResultTabs`. Ils
forment une section, et ce bandeau descend simplement sur mobile, collé sous l'en-tête, où il
devient le second niveau. Revenir à « Mes chiffres » rouvre le dernier écran vu.

Deux niveaux, tous deux atteignables au pouce, et aucune destination cachée. `SECTIONS` et
`sectionDe` vivent dans `@vitae/core/nav`, avec le reste du plan.

**La barre est posée à la racine, pas dans le navigateur d'onglets.** Ce n'est pas un détail : les
recettes et le cours sont des routes de la pile, et une barre portée par les onglets disparaissait
dès qu'on ouvrait une fiche — laissant l'écran sans aucun chemin de retour, l'en-tête ne portant
plus rien. Le navigateur d'onglets reste, sa barre masquée, pour ce qu'il fait de mieux : garder
cinq écrans montés.

Au-dessus de `NAV_BREAKPOINT`, la barre du bas se retire et les quatre sections passent dans
l'en-tête. L'argument qui les en chasse — le pouce — ne vaut pas sur un écran de bureau, où le bas
de la fenêtre est au contraire le point le plus éloigné du regard comme du curseur.

**Le thème a suivi le mouvement.** Il était une bascule dans l'en-tête ; il est trois choix nommés
sur le profil — clair, sombre, système. Une icône ne dit pas son état (une lune se lit aussi bien
« vous êtes en sombre » que « passer en sombre »), et deux états ne peuvent pas exprimer « suis le
téléphone », qui est pourtant le défaut.

### L'écran sur lequel l'application s'ouvre

En natif, une redirection unique par lancement, décidée par `destinationAuDemarrage` : pesée de plus
d'une semaine → `/poids`, profil modifié depuis la dernière ouverture → `/metabolisme`, sinon
`/alimentation`. Elle a remplacé la destination fixe `/metabolisme`, qui ouvrait toujours sur le
chiffre le plus stable de l'application — celui qui a le moins de raisons d'être reconsulté.

La comparaison demande une valeur de plus dans le stockage : `vitae.v1.ouverture`, un horodatage
écrit à chaque lancement et comparé à l'`updatedAt` du profil. Un horodatage et non un drapeau —
un drapeau devrait être remis à zéro par celui qui l'a levé, donc coordonné entre deux écritures ;
deux dates se comparent sans rien coordonner.

**Sur le web, aucune redirection.** `/` reste la page de présentation, pré-rendue et indexable :
quelqu'un qui arrive d'un moteur de recherche n'a pas de profil, et l'envoyer sur un écran de
résultats vide serait le pire accueil possible.

Le risque assumé : une arrivée variable est une arrivée qu'on n'apprend pas. Les deux premiers cas
sont donc rares et font suite à un événement que l'utilisateur a lui-même provoqué ; le troisième
est le cas ordinaire, et c'est celui-là qu'on apprend.

### Deux familles d'images, et quand employer laquelle

| | Ce que c'est | Ce que ça coûte | Où |
|---|---|---|---|
| `ui/doodles/` | personnages **Open Doodles** (Pablo Stanley, CC0), recolorés avec les jetons | ~25 Ko de tracés par fichier | les quatre écrans de résultats |
| `ui/illustrations/` | dessins **géométriques**, composés de primitives et des glyphes du jeu d'icônes | quelques centaines d'octets | états vides, catalogue, fiches, profil, confidentialité, 404 |

Les secondes empruntent leurs motifs au jeu d'icônes par `Glyphe`, plutôt que de recopier les
tracés : une copie de plus est une divergence de plus le jour où les icônes sont redessinées. Le
`strokeWidth` y est divisé par l'échelle, sans quoi une icône agrandie trois fois sortirait avec un
trait trois fois plus épais que celui de la barre d'onglets.

Trois règles tiennent la famille, et les trois viennent d'erreurs faites en la dessinant :

- **Un seul sujet.** L'assiette du catalogue a d'abord été entourée des trois macronutriments ;
  ils flottaient sans s'y rattacher et le blé minuscule passait pour une plante égarée.
- **Pas de cercle derrière un motif qui a deux points et une courbe.** Le glyphe de l'assiette
  agrandi dans un disque se lit comme un **visage** — les volutes de vapeur en guise d'yeux, le
  bord en guise de bouche. Un motif qui marche à vingt pixels dans une barre d'onglets ne marche
  pas forcément à cent.
- **Les mêmes jetons pour les mêmes rôles** : `divider` pour ce qui est inerte ou en retrait,
  `gaugeTrack` pour la portion vide d'une jauge, `primary` pour ce qui est acquis, `primaryInk`
  pour le trait qui porte le sens, `surface2` pour le fond doux. C'est ce qui fait qu'une
  illustration ajoutée demain ressemblera aux autres.

Aucune ne porte de texte : rien à traduire, rien qui grossisse mal, rien qui double le titre voisin.

### Le système visuel

Ce qui rend un écran de cette application reconnaissable tient en six composants plutôt qu'en
conventions — une convention se perd au troisième écran.

| | Rôle |
|---|---|
| `Cadran` | l'arc gradué qui entoure la réponse. **L'arc dit toujours une part d'un tout**, sans exception |
| `Hero` | la réponse de l'écran : le cadran, le grand chiffre en son centre, et la phrase qui dit ce que l'arc mesure. **Un par écran, jamais deux** |
| `Chiffre` | le grand nombre. Space Grotesk 700, chasse fixe, unité en 400 plus petite. Quatre tailles, de la réponse principale à la tuile |
| `Ligne` / `Lignes` | la ligne « libellé à gauche, valeur à droite », et sa pile. Le filet appartient à la pile, pas à la ligne |
| `Card` | fond plein, **jamais d'ombre**. Bordure en clair seulement, où l'écart entre `surface` et `bg` ne suffit pas seul |
| `Overline` | le surtitre 11 px en majuscules espacées, en tête de chaque carte. `niveau` en fait un vrai titre de document |
| `Titre` | un titre et son rang. Le rang est obligatoire : sans lui, le web rendrait un `<h1>` de plus |
| `EncartCours` | le bloc qui explique : une seule forme, quel que soit ce qui le déclenche. Un seul par écran |

Le grand chiffre est l'élément signature, et ce n'est pas arbitraire : c'est une application de
chiffres. Le traitement était réécrit dans huit fichiers avec des tailles et des interlignes qui
divergeaient ; `Chiffre` les remet d'aplomb et impose la chasse fixe, sans laquelle un nombre qui se
met à jour fait sautiller toute la ligne.

**La règle du cadran, et pourquoi elle ne souffre pas d'exception.** L'arc mesure une part : le
métabolisme de base dans la dépense, le repère quotidien dans la dépense, le chemin fait depuis le
poids de départ, la place du quotidien dans le mouvement. Un écran dont la réponse n'est la part de
rien n'a pas de cadran — il a un `Chiffre` en taille `hero`. C'est pourquoi `part` et `legende` sont
obligatoires sur `Hero` : les rendre facultatifs rouvrirait la porte au cadran décoratif, et l'objet
cesserait de vouloir dire quelque chose d'un écran à l'autre.

**Deux couleurs, deux rôles.** `primary` est la couleur de ce sur quoi on agit et de ce qui est
acquis ; `accent` est celle de ce qui se **mesure** face à ce qui était prévu — le repère de dépense
sur la barre de fourchette, le rythme réel face au rythme du plan, le curseur d'IMC. Deux couleurs
d'action rendraient l'interface illisible ; une couleur d'action et une couleur de mesure se lisent
d'elles-mêmes.

**`divider` sépare, `gaugeTrack` mesure.** Les deux sont des gris, et c'est la seule chose qu'ils
ont en commun. Un filet de séparation doit se voir à peine ; le fond d'une jauge doit se lire comme
une valeur — « il reste ça ». Une seule couleur pour les deux donnait soit des filets trop lourds,
soit un arc dont la portion vide s'évanouissait.

### Un écran par question, et deux sous-onglets quand la question est double

« Bouger » traite deux leviers qu'on additionne d'ordinaire à tort, et il le disait déjà — deux
sections, séparées par un intertitre. La distinction était donc écrite, mais elle ne se voyait pas :
quinze cartes se suivaient, et qui venait consulter son programme de la semaine traversait d'abord
sept gestes du quotidien.

`SousOnglets` les met côte à côte : « Mon quotidien » et « Mes séances ». Ce n'est pas de la
navigation — on ne quitte pas l'écran, les deux panneaux restent montés, rien n'est chargé. Ce qui
reste **au-dessus** des onglets n'est pas un reste : ce sont les deux cartes qui parlent des deux
leviers à la fois et qui justifient qu'ils soient séparés.

Deux sous-onglets plutôt que deux routes, pour deux raisons : la barre du bas garde ses cinq
destinations, et le site continue de livrer les deux moitiés dans un seul fichier HTML — le panneau
caché est en `display: 'none'`, comme partout ailleurs.

Visuellement, le segment plein se distingue exprès de la navigation principale, qui est soulignée :
deux barres d'onglets identiques l'une sous l'autre laisseraient croire qu'on a changé de page.

## Écarts assumés avec la maquette

- **Les résultats sont découpés en quatre écrans** au lieu d'un écran unique, avec une adresse par
  sujet. Le profil étant persisté, chaque écran s'ouvre et se partage indépendamment.
- **Les textes ont été réécrits en langage courant.** Les termes techniques restent accessibles en
  second plan (« Perdre du gras », puis « aussi appelé sèche · −10 à −25 % »). Les valeurs
  numériques, elles, restent celles de la maquette.
- **La saisie demande une date de naissance, pas un âge.** L'âge est recalculé à chaque affichage,
  donc un profil enregistré ne vieillit pas faux. Une date de naissance enregistrée passe en
  lecture seule ; « Tout effacer » est la seule sortie.
- **Les illustrations d'écran ne s'affichent qu'au-delà de 768 px.** Sur un téléphone, la largeur
  revient au texte — c'est la règle qu'appliquait déjà le site.
- **Les groupes d'options annoncent `radio` et non `bouton pressé`.** Le site ne le faisait pas, et
  le portage était l'occasion de ne pas reconduire le défaut.
