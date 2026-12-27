# Les calculs

Ce que l'application calcule, avec quelles formules, et quels repères les tests tiennent. Le code est dans `packages/core/src/calc.ts` ; ce document en est la lecture en clair.

## Formules de calcul (le cœur métier)

### Métabolisme de base : Mifflin-St Jeor

```
Homme : MB = 10 × poids(kg) + 6,25 × taille(cm) − 5 × âge + 5
Femme : MB = 10 × poids(kg) + 6,25 × taille(cm) − 5 × âge − 161
```

### Dépense énergétique totale

`DET = MB × facteur d'activité`, avec `facteur = base du quotidien + apport des séances`.

L'activité est saisie sur **deux axes**, parce qu'ils ne varient pas ensemble : on peut marcher
une heure par jour pour aller travailler sans faire de sport, ou s'entraîner cinq fois par semaine
et rester assis le reste du temps. Le NEAT est d'ailleurs la source de variation la plus large
entre deux personnes de même gabarit.

`DAILY`, mouvement du quotidien, sport exclu :

| Index | Libellé UI | Description UI | Base |
|---|---|---|---|
| 0 | Assis toute la journée | Bureau, trajets en voiture ou assis, peu de marche | 1.20 |
| 1 | Assis, mais je marche | Trajets à pied ou à vélo, courses, escaliers | 1.30 |
| 2 | Debout ou en mouvement | Commerce, enseignement, soin, service : rarement assis | 1.45 |
| 3 | Travail physique | Manutention, bâtiment, agriculture, livraison | 1.60 |

`SESSIONS`, entraînement, en plus du quotidien :

| Index | Libellé UI | Description UI | Apport | Séances/sem. |
|---|---|---|---|---|
| 0 | Jamais | Aucune séance dédiée | +0 | 0 |
| 1 | 1 à 2 séances | Environ une heure en tout | +0.05 | 1.5 |
| 2 | 3 à 4 séances | Trois à quatre heures par semaine | +0.12 | 3.5 |
| 3 | 5 à 6 séances | Presque tous les jours | +0.19 | 5.5 |
| 4 | 7 ou plus | Tous les jours, ou deux fois par jour | +0.26 | 7 |

Les apports sont volontairement plus bas que ceux des tables classiques (qui surestiment) : une
séance d'une heure dépense 300 à 400 kcal, soit 150 à 200 kcal par jour une fois lissée sur la
semaine pour trois ou quatre séances, soit de l'ordre de +0,10 sur le facteur, pas +0,35.

Facteur résultant : **1,20 à 1,86**. Valeur par défaut : `daily` 1, `sessions` 1 (×1,35).

`activityLevel(daily, sessions)` ramène les deux axes à un niveau global 0..4 (bandes de facteur
< 1,28 · < 1,40 · < 1,55 · < 1,70 · au-delà), pour les contenus qui dépendent de la dépense totale
et non d'un axe en particulier : répartition assiette / mouvement, ton des conseils.

### Objectifs, fourchettes et protéines

| clé | Libellé | Description UI | min × DET | max × DET | recommandé × DET | protéines g/kg |
|---|---|---|---|---|---|---|
| `seche` | Sèche | Déficit de 10 à 25 % | 0.75 | 0.90 | 0.82 | 2.0 |
| `recomp` | Recomposition corporelle | De −5 % à +5 % | 0.95 | 1.05 | 1.00 | 1.8 |
| `masse` | Prise de masse | Surplus de 5 à 15 % | 1.05 | 1.15 | 1.10 | 1.8 |
| `maintien` | Maintien | Aucun écart | 0.97 | 1.03 | 1.00 | 1.4 |

Objectif par défaut : `seche`.

**Garde-fous obligatoires** (bug corrigé pendant la conception, à ne pas réintroduire) :

```
safeMin = max(DET × goal.min, min(MB, DET))     // jamais sous le MB
safeMax = DET × goal.max
recommandé = clamp(DET × goal.rec, safeMin, safeMax)   // le recommandé RESTE dans [min, max]
```

Indicateurs dérivés :
- `clamped` : vrai si `DET × goal.min < MB` et objectif `seche`
- `raised` : vrai si `DET × goal.rec < safeMin`
- `belowFloor` : vrai si `DET × goal.min` < plancher (1500 kcal homme, 1200 kcal femme)

Un encart d'avertissement (fond `--warn-bg`) s'affiche si `clamped || raised || belowFloor`. Textes exacts dans la section « Copies ».

### Macronutriments

```
protéines(g) = poids × goal.prot
lipides(g)   = (recommandé × 0,28) / 9
glucides(g)  = max(0, (recommandé − protéines×4 − lipides×9) / 4)
```
Pourcentage de chaque barre = kcal du macro / recommandé. Couleurs : protéines `--primary` (ou prop `primaryColor`), lipides `#f9a825`, glucides `#00897b`.

### IMC

```
IMC = poids / (taille_m)²
poids santé = 18,5 × (taille_m)²  →  24,9 × (taille_m)²   (arrondis à l'entier)
```

Bandes (libellé + couleur) :

| IMC < | Libellé | Couleur |
|---|---|---|
| 18.5 | Insuffisance pondérale | `#0288d1` |
| 25 | Corpulence normale | `#2e7d32` |
| 30 | Surpoids | `#f9a825` |
| 35 | Obésité modérée | `#ef6c00` |
| 40 | Obésité sévère | `#d84315` |
| ∞ | Obésité massive | `#b71c1c` |

**Jauge IMC** : 4 segments égaux de 25 % affichés (`< 18,5` / `18,5 – 25` / `25 – 30` / `> 30`). Le curseur doit être positionné **par morceaux**, sinon il tombe dans la mauvaise bande (bug corrigé) :

```js
const seg = [[15,18.5],[18.5,25],[25,30],[30,40]];
// index i de la bande contenant l'IMC :
position% = i*25 + clamp((imc - lo)/(hi - lo), 0, 1) * 25   // puis clamp 2..98
```

### Poids cible

Trois propositions, dépendantes de l'IMC (arrondies à 0,1 kg) :

- IMC ≥ 25 : `healthy` « Haut du poids santé » / « IMC 25 » = 24,9×m² ; `mid` « Milieu du poids santé » / « IMC 22 » = 22×m² ; `step` « Première étape » / « −5 % de poids » = poids×0,95
- IMC < 18,5 : `healthy` « Bas du poids santé » / « IMC 18,5 » = 18,6×m² ; `mid` idem 22×m² ; `step` « +5 % de poids » = poids×1,05
- sinon : `cut` « Sèche légère » / « −5 % de poids » ; `stable` « Poids stable » / « recomposition » = poids ; `gain` « Prise de masse » / « +5 % de poids »

Sélection par défaut : IMC ≥ 25 → `step` si objectif `masse`, sinon `healthy` ; IMC < 18,5 → `step` si objectif `seche`, sinon `healthy` ; IMC normal → `gain` / `cut` / `stable` selon l'objectif. Le choix manuel est réinitialisé quand l'objectif change.

### Projection

```
rythme (kg/semaine) = (recommandé − DET) × 7 / 7700
écart = poidsCible − poids
projection valide si |rythme| ≥ 0,03 et |écart| > 0,2 et signe(écart) == signe(rythme)
semaines = ceil(|écart / rythme|)
mois = semaines / 4,345
date d'atteinte = aujourd'hui + semaines×7  →  format fr-FR { month: 'long', year: 'numeric' }
```

Courbe : horizon = `clamp(semaines, 4, 78)`, un point par semaine, `poids(t) = poids + rythme × t` borné au poids cible. Échelle Y = [min(poids, cible) − 1,5 ; max(...) + 1,5]. Repères X toutes les 2 / 4 / 8 / 13 semaines selon l'horizon (> 12 → 4, > 26 → 8, > 52 → 13).

Les libellés d'axe sont des `<text>` à l'intérieur du SVG. La maquette devait les positionner en HTML sous le graphique, faute de pouvoir les y mettre ; la contrainte n'existe plus, et `react-native-svg` les rend de la même façon sur les trois plateformes.

### Répartition de l'écart (mouvement / alimentation)

Part de l'écart attribuée au mouvement selon le niveau d'activité : `[0.45, 0.35, 0.25, 0.15, 0.10]`.

```
écart = DET − recommandé
kcal par le mouvement = |écart| × part
kcal en moins dans l'assiette = |écart| × (1 − part)
```

### Recettes proposées

La page « Manger » ne fabrique pas de menu au gramme près : elle propose des plats à cuisiner. Une
liste de portions pesées se lit bien mais ne se cuisine pas.

Les plats sont les recettes de l'application, et elles seules (`packages/content/recettes/*.md`).
Le moteur (`packages/core/src/recipes.ts`) ne les importe pas — `packages/content` dépend de lui —,
il les reçoit de l'appelant sous une forme réduite : le `slug`, les kcal et les protéines **pour
une portion**, le `slot` (`matin` ou `plat`), la `base` (ingrédient dominant, pour la variété) et ce
que la recette `contient` (pour les filtres).

Il a longtemps porté un second catalogue, soixante-seize plats renvoyant vers une **recherche** sur
Marmiton ou Femme Actuelle — une recherche et non une recette précise, parce que les valeurs
nutritionnelles publiées par ces sites sont calculées automatiquement et parfois très fausses
(19 g de protéines pour 427 g de poulet rôti). Il comblait ce que l'application ne couvrait pas
encore. Elle couvre désormais une journée entière pour chaque profil, et il a été retiré : quand
des filtres ne laissent rien pour un repas, le repas sort sans proposition et l'écran le dit.

Pour ajouter un plat : écrire la recette. Les ingrédients implicites (viande, poisson, œufs,
laitier selon la `base`) sont dérivés automatiquement ; les autres se déclarent dans `contient`, et
un test relit les ingrédients pour vérifier qu'aucun n'a été oublié.

Sélection, dans `buildRecipeSuggestions()` :

| Étape | Règle |
|---|---|
| Budget du repas | 25 % de l'apport visé au petit-déjeuner, 35 % au déjeuner, 30 % au dîner ; les 10 % restants sont la collation |
| Filtres | `excluded` écarte les plats concernés ; « Végétarien » couvre aussi le poisson. Enregistré dans le profil |
| Vivier | en déficit (sèche, recomposition), tout ce qui tient 7 g de protéines pour 100 kcal ; s'il en reste moins de 8, les 8 plus denses — un repas sans proposition serait pire qu'un repas moins dense. Hors déficit, tout ce qui passe les filtres : l'objectif agit par les portions |
| Tirage | aléatoire dans le vivier, graine dérivée du profil **et du jour** : reproductible d'un rendu à l'autre — sinon le serveur et le client afficheraient deux plats différents —, et renouvelé chaque matin |
| Plats retenus | `retenus` fixe un plat par repas. Il sort seul pour ce repas, à sa part. Choisi parmi les propositions du jour, il ne rebat rien : le tirage l'avait déjà compté, les autres repas gardent leurs plats. Venu d'ailleurs — mis au menu depuis sa fiche —, il s'impose : il n'est proposé nulle part, et sa base compte dans la variété des autres repas. Il est ignoré tant qu'un filtre l'écarte (le choix reste enregistré : lever le filtre le ramène), si la recette n'existe plus ou si son moment n'est pas celui du repas ; le plancher de densité et la variété ne l'écartent pas — ce sont des garde-fous sur ce qui est *proposé*, pas sur ce qui est *choisi* |
| Variété | deux plats par repas, jamais la même base dans un repas ; les bases sont suivies séparément pour le matin et pour les plats. C'est une préférence : si rien d'autre ne reste, un plat de même base sort quand même |
| « Changer » | `offsets[slotKey]` avance d'un cran dans l'ordre tiré, pour ce créneau seul, et fait le tour. Vit dans l'état du composant, pas dans le profil : c'est le geste d'une visite |
| Portions | `budget / kcal` arrondi au demi, plafonné à 2 : au-delà, le manque est annoncé plutôt que couvert par une portion démesurée |

La recette est un lien, « choisir » et « changer » des boutons posés à côté : un bouton dans un
lien est du HTML invalide.

Le menu du jour (`packages/core/src/menu.ts`) est ce qui a été retenu : il s'enregistre avec sa date
(`vitae.v1.menu`) et ne vaut que pour elle — lu un autre jour, il est vide. Son total se dit en une
phrase face au repère, jamais en jauge : c'est un projet de journée, pas un relevé de ce qui a été
mangé, et rien n'est gardé des jours passés.

Le mouvement est traité sur deux registres distincts, jamais additionnés dans une même liste.

**1. Le NEAT** (`packages/core/src/neat.ts`, catalogue `NEAT_ACTIONS`) : des gestes du quotidien, répétables
tous les jours, sans récupération. Indexés sur le seul axe `daily` : le nombre de séances n'y change
rien. kcal ≈ `MET × poids × minutes / 60`, arrondi au multiple de 5.

| Libellé | MET | min | crans `daily` |
|---|---|---|---|
| Marcher 30 min de plus dans la journée | 4.3 | 30 | 0, 1, 2 |
| Se lever 3 min par heure | 2 | 24 | 0, 1 |
| Prendre les escaliers, 10 min cumulées | 8 | 10 | 0, 1, 2 |
| Passer les appels debout ou en marchant | 2.5 | 30 | 0, 1 |
| Faire les trajets courts à vélo | 6.8 | 20 | 0, 1, 2 |
| Ménage, courses, jardinage | 3.5 | 30 | 0, 1, 2, 3 |
| Une marche de 15 min après le repas | 3.5 | 15 | 1, 2, 3 |

Chaque geste porte en plus un pictogramme et deux textes de détail — *pourquoi ça marche* et
*comment s'y prendre* — qui alimentent sa fiche à l'écran (voir « Expliquer sans faire un mur »).
Le pictogramme n'est pas décoratif : dans une liste de sept lignes qui se ressemblent, c'est lui
qu'on retrouve du regard avant d'avoir relu le libellé.

Conseils NEAT par cran de mouvement quotidien : voir `NEAT_TIPS`, textes à reprendre verbatim.

`movementSplit()` départage les deux dépenses : le NEAT vaut `MB × (base − 1)`, les séances valent
`MB × add`, chacun sur son axe de saisie. La somme redonne `DET − MB`.

**2. Les séances** (`packages/core/src/training.ts`) : un stimulus, pas un moyen de dépenser. Le programme
n'est pas un texte fixe : `buildSetup()` calcule séries, répétitions, repos et variantes à partir du
profil, puis `explainSetup()` produit la liste des adaptations affichées à l'utilisateur, construite
sur les valeurs finales.

| Entrée du profil | Effet sur les séances |
|---|---|
| Objectif | fourchette de répétitions (masse 8–12, sèche 12–15, recomp 10–14, maintien 10–15), repos de base (90 / 60 / 75 s), 4 séries en masse |
| Âge ≥ 40 | +15 s de repos, échauffement allongé à 6–8 min |
| Âge ≥ 55 | +30 s de repos, plancher à 10 répétitions, échauffement 8–10 min, semaine allégée périodique |
| Âge ≥ 60 | bloc équilibre en fin de séance, sauts remplacés par du tempo lent, chaise murale → lever de chaise |
| Âge ≥ 65 | +45 s de repos, semaine plafonnée à 3 séances |
| IMC ≥ 30 | répétitions × 0,7, aucune progression par saut, cardio sans impact |
| IMC < 18,5 | aucun cardio ajouté |
| Sexe femme | poussées démarrées mains surélevées ; après 50 ans, charge maintenue sur hanches et jambes (densité osseuse) |
| Sexe homme ≥ 45 | plancher de deux séances justifié par la perte de masse musculaire |
| Déficit ≥ 15 % | +15 s de repos, volume contenu |
| Poids | dépense estimée de chaque séance (`MET × poids × durée`, repos comptés à 2 MET) |

## Repères vérifiés par les tests

- Au-delà d'un IMC de 30, les protéines sont calculées sur un poids ajusté (haut du poids santé
  + 25 % de l'excès) plutôt que sur le poids total ; les lipides ne descendent jamais sous
  0,6 g/kg ; il reste toujours au moins 10 % de l'énergie en glucides. `plan.test.ts` vérifie ces
  bornes sur 60 combinaisons de profils, de niveaux d'activité et d'objectifs.
- La journée alimentaire est engendrée, pas rédigée : les portions découlent des macros, avec un
  plafond par aliment et un rééquilibrage final sur les féculents. Le menu tombe à moins de 1 % de
  l'apport visé sur tous les profils testés.
- La semaine d'entraînement suit les repères usuels : au moins deux séances de renforcement (OMS),
  48 h entre deux séances des mêmes muscles, progression par répétitions avant progression par
  difficulté, arrêt des séries deux à trois répétitions avant l'échec.
- Les garde-fous de la fourchette (`safeMin`, recommandé borné) et le positionnement par morceaux
  du curseur IMC sont implémentés tels que décrits, avec commentaires dans `calc.ts`.
- Les seize notions du cours portent des identifiants uniques, utilisables tels quels dans une
  adresse, et se suivent de 1 à 16 dans l'ordre des chapitres (`cours.test.ts`). Un slug est à la
  fois une adresse indexée et une clé de progression : le dupliquer ferait pointer deux notions sur
  la même page, le renommer casserait un lien et remettrait la progression à zéro — et ni l'un ni
  l'autre ne se verrait à l'écran.
- La semaine d'entraînement dit la même chose en toutes lettres et en sept pastilles : chaque jour
  nommé dans la phrase est marqué, et deux séances ne tombent jamais sur trois jours d'affilée.
- Le chemin parcouru sur le poids se compte de la même façon en perte et en prise, se borne à 1
  plutôt que de repartir en arrière, et ne rend rien quand le départ et la cible se confondent.
- Il n'y a **jamais deux encarts sur un écran** : `encartDeLEcran` rend un drapeau levé s'il y en a
  un, la suite du cours sinon, rien une fois les seize notions lues — et une notion déjà lue ne
  rejoue pas son drapeau (`cours.test.ts`).
- Chaque chemin de l'application tombe dans exactement une section, détail compris : une fiche de
  recette est dans « Recettes », une notion dans « Comprendre », les réglages dans « Profil ». La
  comparaison se fait au segment et non au préfixe — sans quoi `/recettes-du-jour` serait dans la
  section des recettes (`nav.test.ts`).
