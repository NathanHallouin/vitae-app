# Architecture

Comment le dépôt est découpé, et pourquoi. Les pièges rencontrés en chemin sont dans [pieges.md](pieges.md), l'interface dans [design.md](design.md).

## Architecture

Un dépôt, quatre paquets, deux cibles de livraison.

```
apps/app/            application Expo — iOS, Android, et le site par export statique
packages/core/       métier pur : calculs, plan, entraînement, recettes, persistance, textes
packages/content/    62 recettes en Markdown, compilées en module TypeScript, leur recherche, et le pont vers le moteur et la liste de courses
tools/               scripts de génération (jetons, icônes, polices, sitemap, manifeste, service worker)
store/               fiches App Store et Play Store, conformité
```

### Pourquoi une seule base de code

Le site était auparavant une application Next.js distincte. Deux interfaces pour un même produit,
c'est deux fois la charge de maintenance et une divergence garantie à moyen terme. Expo Router sait
rendre les mêmes écrans en natif et les exporter en HTML statique : le site est désormais un mode
de livraison de l'application, pas un projet parallèle.

Ce que le changement coûte, et qu'il faut assumer : le paquet JavaScript est plus lourd qu'un
rendu serveur React. Ce qu'il rapporte : un seul écran à écrire, un seul jeu de textes, un seul
thème.

Ce qui a été préservé de l'ancien site, parce que l'acquisition en dépend : chaque route est
**pré-rendue en HTML** à la compilation, une page par recette comprise. Titres, descriptions,
canoniques et données structurées `Recipe` sont dans le fichier livré, lisibles sans exécuter une
ligne de JavaScript. La CI le vérifie sur le fichier produit, pas sur l'intention.

### Métier partagé (`packages/core`)

| Module | Rôle |
|---|---|
| `calc.ts` | Mifflin-St Jeor, DET, fourchettes, IMC, macros, poids cible, projection, répartition assiette / mouvement |
| `constants.ts` | données de référence et libellés en langage courant |
| `training.ts` | séances de renforcement, adaptées à l'âge, au sexe, au poids, au métabolisme et à l'objectif |
| `neat.ts` | mouvement du quotidien (NEAT), tenu à part des séances |
| `recipes.ts` | le moteur des propositions : deux recettes par repas, tirées chaque jour dans le catalogue que l'appelant lui passe ; filtres, plancher de densité, variété, plats retenus et recettes gardées |
| `menu.ts` | le menu du jour : la part d'un plat pour un repas, le total de ce qui est choisi, et les textes qui le disent |
| `courses.ts` | la liste de courses : lire une ligne d'ingrédient, n'additionner que ce qui est sûr, écrire le texte à partager |
| `nutrition.ts` | conseils alimentaires selon l'objectif |
| `quantites.ts` | mise à l'échelle des quantités d'une recette |
| `rappels.ts` | rappels anti-sédentarité : plages horaires, créneaux, messages, réglage persisté |
| `suivi.ts` | pesées dans le temps : tendance, courbe, comparaison au plan |
| `donnees.ts` | modifier ce qui est enregistré sans en perdre : relire avant d'écrire, restaurer en bloc, dire ce qui a échoué |
| `sauvegarde.ts` | export et import des données locales, en JSON : profil, pesées, notions lues, recettes gardées. Le menu et la liste de courses, choses de la semaine, n'y sont pas |
| `state.ts` | état du formulaire de saisie et validation |
| `storage.ts` | profil, pesées, notions lues, dernière ouverture, menu du jour, recettes gardées et liste de courses, versionnés (`vitae.v1.profile`, `vitae.v1.suivi`, `vitae.v1.lu`, `vitae.v1.ouverture`, `vitae.v1.menu`, `vitae.v1.favoris`, `vitae.v1.courses`), support **injecté**. Le menu porte sa date et ne vaut que pour elle. Un historique illisible est copié sous `vitae.v1.suivi.secours` avant d'être remplacé, et sort avec la sauvegarde |
| `format.ts` | formats français (espace insécable, virgule décimale, `−` U+2212) |
| `date.ts` | âge calculé depuis la date de naissance, fraîcheur du poids (7 jours) |
| `tokens.ts` | palette claire et sombre, échelle typographique, rayons |
| `icons.ts` | le nom des icônes, pas leur tracé |
| `nav.ts` | les quatre sections, les quatre écrans de résultats, et l'écran sur lequel l'application s'ouvre |
| `explainers.ts` | les textes d'explication, en quatre chapitres de quatre notions |
| `cours.ts` | les seize notions à plat : rang, adresse, chapitre, et quel encart chaque écran montre |
| `legal.ts` | politique de confidentialité |

Rien ici n'importe React, ni `react-native`, ni `node:fs`. C'est ce qui permet aux tests de
tourner sous `bun test` sans environnement de rendu.

Trois choix méritent d'être connus avant de toucher au code :

- **`storage.ts` ne connaît aucun support.** Il expose un contrat synchrone et l'application lui
  injecte MMKV ou `localStorage` au démarrage. Sans cela, il faudrait une branche de plateforme
  dans un module qui doit rester pur.
- **Le nom des icônes est du métier.** `constants.ts` et `nav.ts` désignent une icône par option
  d'activité et par écran ; le tracé, lui, vit dans l'interface. `Record<IconName, ReactNode>` fait
  échouer la compilation si le jeu dessiné et le jeu désigné divergent.
- **Les textes d'explication et les jetons de couleur sont des données.** Ils étaient du JSX et du
  CSS recopiés ; ils sont désormais engendrés (`tools/build-tokens.ts`) ou lus directement.

### Application (`apps/app`)

Expo SDK 58, React Native 0.88, expo-router en routes typées, Tailwind 4 par Uniwind, `react-native-svg`,
MMKV, Reanimated.

```
app/
  _layout.tsx           polices, thème, profil, pile de navigation
  +html.tsx             le document HTML — web uniquement, rendu à la compilation
  index.tsx             présentation ; en natif, une redirection unique vers « Aujourd'hui »
  confidentialite.tsx   politique de confidentialité
  reglages.tsx          rappels et données — atteint depuis le profil
  (tabs)/               « Aujourd'hui », les quatre pages de détail et le profil, tirés d'`ECRANS_MONTES`
  recettes/             index et détail, `generateStaticParams` pour le pré-rendu
  comprendre/           le cours : sommaire et une route par notion, pré-rendues elles aussi
src/
  components/
    layout/             ce qui encadre un écran : en-tête, barre des sections, cadre d'une page de détail, balises de tête
    screens/            le contenu d'un écran, découpé en cartes
    recette/            l'atelier de cuisine et les filtres du catalogue
    ui/                 le système visuel : Bloc, Chiffre, Ligne, Card, Fiche, Repliable, icônes…
  state/                le profil, point de passage unique vers les données persistées
  theme/                palette, mouvement, bascule clair / sombre
  lib/                  les adaptateurs de plateforme, et eux seuls
    store.ts            MMKV — et `store.web.ts`, que Metro choisit sur le web
    rappels.ts          notifications locales — et `rappels.web.ts`, qui ne fait rien
    route.ts            le seul endroit où une adresse du métier devient une route typée
    polices.ts          `expo-font` — et `polices.web.ts`, les `@font-face` faisant le travail
```

`lib/` ne contient que ce qui dépend de la plateforme, et c'est une règle : quand un fichier y
atterrit sans avoir de variante `.web`, c'est qu'il appartient au métier ou à un composant.

### D'où vient la navigation instantanée

Ce n'est pas un réglage mais une conséquence, et chaque point compte :

1. **Rien n'est chargé.** Le profil est en mémoire, les calculs sont des fonctions pures mémoïsées
   dans `ProfileProvider`, les recettes sont compilées dans le paquet. Aucun écran n'a d'état de
   chargement, parce qu'aucun écran n'a rien à attendre.
2. **MMKV lit de façon synchrone.** Le profil est disponible dès l'initialisation de l'état, donc
   l'application s'ouvre sur les chiffres et non sur un écran vide qui se remplit après coup.
   `AsyncStorage` aurait imposé un rendu vide à chaque démarrage.
3. **Les écrans restent montés.** « Aujourd'hui », ses pages de détail et le profil ne sont jamais
   démontés, seulement endormis hors écran
   (`activityEnabled`) : y revenir n'est qu'un changement de visibilité, et le défilement est
   retrouvé là où on l'avait laissé. Leurs effets, eux, sont coupés puis relancés à chaque retour.
4. **Les transitions sont natives.** `react-native-screens` les rend au niveau du système : elles
   ne passent pas par le fil JavaScript et restent fluides même pendant un recalcul.
5. **Les polices sont attendues avant le premier rendu**, en natif seulement. Le splash tient
   l'écran pendant ce temps : pas d'écran blanc, et pas de saut de police — un défaut que l'œil lit
   comme de la lenteur alors que tout est déjà là.

### Le suivi de poids, et pourquoi il ne se superpose pas à la projection

L'application recommandait déjà de refaire le calcul tous les 4 à 5 kg sans donner de quoi le
constater. `packages/core/src/suivi.ts` comble ce trou : une pesée par jour, la tendance qu'elles
dessinent, et la comparaison au rythme que le plan prévoit.

Trois décisions valent d'être connues :

- **La tendance est une régression sur tous les points, pas un écart entre le premier et le
  dernier.** Le poids d'un jour donné varie d'un ou deux kilos avec l'eau et le sel ; deux points
  mal choisis annoncent une perte spectaculaire ou une reprise inquiétante, l'une comme l'autre
  fausses. Un test le vérifie sur une série où le dernier point est aberrant.
- **La courbe réelle a son propre dessin, sans se superposer à la projection.** C'était l'intention
  d'origine, et elle ne tient pas : la projection repart du poids d'*aujourd'hui* à chaque
  recalcul, elle n'a donc aucune origine commune avec un historique qui remonte le temps. Les deux
  courbes partageraient un cadre en racontant deux échelles de temps différentes. La comparaison se
  fait donc en toutes lettres — « vous suivez le rythme prévu », « vous avancez moins vite » —, ce
  qui est de toute façon ce qu'on vient chercher.
- **L'abscisse suit les jours, pas le rang des pesées.** Se peser trois fois en une semaine puis
  plus rien pendant un mois donnerait, à pas régulier, une courbe qui ment sur le temps écoulé.

### Sortir ses données, et les faire rentrer

Sans compte ni serveur, trois gestes ordinaires détruisent des mois de pesées : vider les données
du navigateur, naviguer en privé, changer d'appareil. `sauvegarde.ts` est le seul filet, et il est
livré **en même temps** que le suivi — créer des données auxquelles on tient sans porte de sortie
serait leur tendre un piège.

Le geste diffère par plateforme, et c'est la seule différence : sur le web, un vrai fichier dans les
deux sens ; en natif, la feuille de partage du système pour sortir, un champ à coller pour rentrer.
Ni `expo-file-system` ni `expo-sharing` : deux modules natifs de plus, donc un `prebuild` et deux
lignes à justifier dans les fiches des magasins, pour un fichier de quelques kilo-octets.

Le format porte une version et des noms de champs explicites plutôt que la forme interne du
stockage : la [feuille de route](ROADMAP.md) prévoit qu'il devienne un jour un format d'import serveur. Il ne contient ni
identifiant, ni jeton, ni rien qui désigne un appareil.

Deux points à ne pas défaire : la lecture juge **chaque pesée séparément** — rejeter deux ans
d'historique parce qu'une entrée est corrompue serait la pire réponse possible — et la restauration
**remplace** plutôt que de fusionner, parce qu'une fusion trancherait des jours présents des deux
côtés sans que personne ne voie ce qui a été choisi.

### Le site s'installe, et fonctionne hors ligne

C'est le cas type : aucun compte, aucune requête, tout est calculé sur l'appareil et les recettes
sont dans le paquet. Une application qui n'a rien à charger n'a aucune raison de rester un onglet,
ni de montrer une page d'erreur quand le réseau manque.

Deux fichiers engendrés y suffisent, et aucun ne s'écrit à la main :

- **`manifest.json`** (`tools/build-seo.ts`) reprend le nom, le nom court, la couleur de thème et
  la description d'`app.config.js`, qui les déclarait déjà pour le natif. Ses icônes viennent de
  `tools/build-icons.ts`, dont une *maskable* dessinée plus petite dans son carré — Android rogne
  jusqu'à la forme du thème du téléphone, et la flamme en sortait amputée.
- **`sw.js`** (`tools/build-sw.ts`) est écrit **après** l'export, seul moment où le nom empreinté du
  paquet et de la feuille de style est connu. Le manifeste seul ne suffisait pas : Chrome ne
  proposait pas l'installation tant qu'il n'y avait pas de service worker.

Trois règles, et se tromper sur l'une se paie cher :

| | Pourquoi |
|---|---|
| Les pages : **réseau d'abord**, cache en secours | Le cache d'abord est le piège du service worker : une version fautive reste servie indéfiniment, sans recours |
| Les ressources empreintées : **cache d'abord** | Leur nom change à chaque build ; une réponse en cache ne peut pas être périmée, seulement absente |
| Le précache est **tolérant** | `cache.addAll()` est tout ou rien : une seule adresse en échec vidait l'installation entière, en silence |

Le cache est versionné sur l'empreinte du paquet et les autres sont supprimés à l'activation : il
n'y a jamais deux versions du site en mémoire.

### Les rappels anti-sédentarité

L'écran « Bouger » explique que se lever quelques minutes par heure est le geste qui casse le mieux
la sédentarité. Le réglage y a d'abord été posé juste sous cette phrase, et l'argument se tenait :
c'en était la suite immédiate. Ce qui n'a pas tenu, c'est le **retour** — décaler une plage d'une
heure obligeait à retrouver un écran de conseils, à le parcourir et à repérer une carte au milieu.
Un réglage se cherche là où l'on cherche les réglages ; il vit donc dans `/reglages`, et l'écran
« Bouger » garde une carte qui dit son état et y mène (`RappelsLien`).

**Le réglage porte des plages, et non une plage.** Une seule bande continue de 9 h à 19 h ne
ressemble à aucune journée réelle : elle sonne pendant le déjeuner, pendant le trajet, pendant la
sieste d'un enfant. Or un rappel qui tombe au mauvais moment ne coûte pas zéro — c'est celui-là qui
fait couper les notifications de l'application, et avec elles les douze autres qui étaient utiles.
On règle donc autant de plages qu'on veut (quatre au plus), à la demi-heure, avec des plages toutes
faites — matinée, après-midi, soirée — pour éviter le réglage manuel dans le cas courant.

Trois règles tiennent la normalisation, et chacune évite un réglage qui s'afficherait bien sans
rien produire : les bornes de chaque plage sont ramenées dans la journée et arrondies au pas, les
plages sont triées, et celles qui se chevauchent **ou se touchent** sont fusionnées — deux plages
superposées feraient sonner deux fois la même minute. Une liste vide repart des plages par défaut :
un interrupteur allumé doit sonner.

Le partage des rôles est le même que partout ailleurs. `packages/core/src/rappels.ts` calcule
*quand* et *quoi*, en fonctions pures couvertes par trente-six tests — c'est là que sont les cas
tordus : bornes incluses, plage inversée, fusion, plafond de soixante-quatre notifications en
attente qu'impose iOS. `apps/app/src/lib/rappels.ts` se contente de le dire au système.

L'ancien réglage — une plage unique en `debutHeure` / `finHeure` — est **relu et converti** par
`loadRappels`. Sans cela, quelqu'un qui avait allumé ses rappels les aurait vus se replacer
silencieusement sur les heures par défaut à la mise à jour.

Trois décisions à connaître avant d'y toucher :

- **Notifications locales, jamais poussées.** Programmées sur l'appareil, sans jeton d'envoi et
  sans serveur. C'est ce qui permet de garder « aucune donnée collectée » chez Apple comme chez
  Google. Passer aux notifications distantes exigerait un identifiant d'appareil, donc une
  déclaration de collecte dans les deux fiches.
- **À heure fixe, pas sur une inactivité constatée.** Détecter l'immobilité demanderait le
  podomètre ou les données de santé — une permission sensible, pour un gain discutable.
- **Silencieux, sans vibration.** `VIBRATE` est refusée exprès dans `app.config.js` : quatorze
  vibrations par jour font désinstaller l'application le jour même.

### Les photos de recettes

L'application n'avait jamais affiché une seule image bitmap : icônes et images de partage sont
engendrées, tout le reste est vectoriel. La chaîne est donc neuve, et elle attend des fichiers —
`photos/<slug>.jpg`, un par recette, le lien se faisant par le nom. Aucune recette n'a eu à
changer, et `photos/CHOIX.md` dit ce que chacune doit montrer.

`tools/build-photos.ts` produit trois largeurs en AVIF et en WebP, plus un **aperçu flou de seize
pixels** embarqué en base64 dans le paquet. Sans lui, la place n'est pas tenue et le texte saute
quand la photo arrive.

**Un vrai `<img>`, pas l'`Image` de react-native-web.** C'est le point technique de toute
l'affaire : `Image` rend un `<div>` avec une image de fond, donc ni `srcset`, ni `sizes`, ni
chargement différé, ni format alternatif — le navigateur téléchargerait la même image pour une
vignette de 300 px et pour un écran dense. `Photo.web.tsx` emploie donc les balises du document
directement, comme `+html.tsx` le fait déjà. Mesuré : pour un emplacement de 260 points, le
navigateur choisit l'AVIF de 400 px et ne télécharge que celui-là.

Trois décisions qui se paient si on les défait :

- **Le catalogue montre les photos quand elles y sont toutes.** Une rangée où deux cartes en ont
  une et la troisième non ne se lit pas comme un catalogue en cours de constitution, mais comme une
  carte cassée. La fiche, elle, n'attend pas : une photo ajoutée aujourd'hui s'y voit aujourd'hui.
- **Le visuel de la fiche est hors du `large ?`.** Il y était, donc absent du HTML livré, où
  `useWindowDimensions()` vaut zéro — et le JSON-LD annonçait une image que la page ne montrait
  pas.
- **Rien en natif, et c'est assumé.** Sans serveur, une photo doit être embarquée dans le paquet ;
  soixante-deux, même réduites, alourdissent le téléchargement de l'application pour des fiches qui
  se lisent très bien sans. `src/lib/photos.ts` porte la décision et dit ce qu'il faudrait faire
  pour l'ouvrir.

### La seule concession de plateforme

Le moment de la lecture du stockage, et rien d'autre. En natif, MMKV lit tout de suite. Sur le web,
les pages sont pré-rendues par Node, où `localStorage` n'existe pas : lire au premier rendu
produirait un balisage différent de celui qui a été livré, et React refuserait l'hydratation.

`LECTURE_IMMEDIATE`, exporté par `apps/app/src/lib/store.ts` et sa variante `.web.ts`, porte cette
différence — décidée par le fichier que Metro choisit, pas par un test à l'exécution.
