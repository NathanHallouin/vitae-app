# Les recettes deviennent le menu de la journée : conception

27 décembre 2026. Cinq étapes livrables une à une : le ménage, la fiche qui connaît son lecteur, le
menu du jour, les favoris, la liste de courses.

## Intention

L'application dit combien manger, et publie soixante-deux recettes aux valeurs contrôlées. Les deux
se croisent à peine. « Manger » tire deux plats au sort par repas et oublie tout dès qu'on quitte la
page ; la fiche d'une recette ignore qui la lit ; rien de ce qu'on aime ne se garde ; et pour
cuisiner, il faut recopier les ingrédients à la main.

Le but : qu'on passe du repère (« 2 100 kcal aujourd'hui ») à l'assiette (« ce midi le chili, une
portion et demie ») puis au panier (« trois oignons, 600 g de bœuf haché ») sans quitter
l'application et sans rien calculer.

## Buts

- **La fiche dit la part de son lecteur** : combien de portions pour ce repas, ce que cela apporte,
  ce qui manque.
- **On choisit son menu** au lieu de subir un tirage, et le choix tient jusqu'au lendemain.
- **On garde ce qu'on aime**, et l'application s'en sert pour proposer.
- **On sort avec une liste de courses** additionnée, à cocher, à partager.
- **Plus aucun lien vers un site de recettes extérieur**, et un filtre « sans laitages ».

## Hors périmètre

- Écrire de nouvelles recettes, ou ajouter glucides et lipides aux fiches : ce sont des valeurs
  nutritionnelles à estimer puis à faire relire, un autre chantier.
- Les photos en natif (`apps/app/src/lib/photos.ts` porte la décision).
- Planifier une semaine entière. Le menu est celui du jour ; la liste de courses, elle, accepte
  autant de plats qu'on veut.
- Rayons du magasin, articles ajoutés à la main dans la liste.
- Critères de recherche dans l'adresse, comptes, synchronisation.

## Ce qu'il ne faut surtout pas faire

- **Devenir un compteur de calories.** Le menu est un projet de journée, pas un relevé de ce qui a
  été mangé. Aucune jauge qui se remplit, aucun historique des jours passés, aucune série à tenir.
  Le total du menu est une phrase. C'est la règle déjà posée par la refonte « Solaire ».
- **Laisser un favori contourner un garde-fou.** Un favori passe devant à qualité égale ; il ne
  franchit ni le plancher de densité protéique en déficit, ni un filtre d'ingrédients, ni la règle
  de variété.
- **Additionner à tort dans la liste de courses.** Deux lignes ne fusionnent que si l'on est sûr
  qu'elles désignent la même chose dans la même unité. Deux lignes séparées coûtent un coup d'œil ;
  une fusion fausse coûte un plat raté.
- **Annoncer « sans laitages » sur une recette qui en contient.** Le filtre vaut ce que valent les
  déclarations `contient` ; elles se vérifient par un test, pas à l'œil.
- **Faire diverger le HTML livré.** Favoris, menu et liste n'existent pas au pré-rendu. Le premier
  rendu du navigateur doit être celui du fichier ; ce qui est personnel arrive après, par le même
  mécanisme que le profil (`LECTURE_IMMEDIATE`).
- **Dégrader le référencement** des soixante-deux fiches et du catalogue : titres, descriptions,
  canoniques, JSON-LD et contenu pré-rendu ne bougent pas.

## Les approches envisagées

1. **Une couche par-dessus l'existant.** Retenue. Les Markdown gardent leur format, le moteur de
   suggestions reste le même moteur ; on ajoute trois petites données locales (favoris, menu,
   courses) et des fonctions pures dans `packages/core`. Les lignes d'ingrédients, en texte libre,
   sont lues par un analyseur tolérant vérifié sur le catalogue entier. Chaque étape se livre seule.
   Ce que cela coûte : la liste de courses n'aura pas de rayons, et certaines lignes resteront
   séparées faute de certitude.
2. *Restructurer le contenu d'abord.* Chaque ingrédient devient un objet (quantité, unité, nom,
   rayon) dans le frontmatter. Liste de courses parfaite, mais 477 lignes à réécrire à la main, un
   format d'écriture plus lourd pour chaque future recette, et rien de visible avant la fin.
3. *Un planificateur de semaine.* Plus proche de la façon dont on fait ses courses, mais c'est une
   autre application : sept jours à remplir, un écran de plus dans une navigation qui n'a qu'un
   niveau, et une pente directe vers le journal alimentaire que l'application refuse d'être.

Le choix de l'approche est celui de l'auteur du document : l'utilisateur a validé ce qu'il verrait,
pas la manière de le construire.

## Ce que l'utilisateur a validé

Mot pour mot, le 27 décembre :

1. Une fiche qui te connaît. Ouverte depuis « Manger », elle se règle sur ta portion et dit ce
   qu'elle couvre : « ton déjeuner : 690 kcal sur 700, 52 g de protéines ».
2. Choisir au lieu de tirer au sort. Sur « Manger », retenir un plat le fixe pour la journée. Le
   total des plats retenus s'affiche face à ton repère, et le choix est gardé d'une visite à
   l'autre.
3. Garder. Un favori sur chaque recette, « Mes recettes » en tête du catalogue, et les favoris
   proposés en premier.
4. Une liste de courses. Les ingrédients des plats retenus sont additionnés, à cocher et à partager.
5. Le ménage. Les liens extérieurs disparaissent et « sans laitier » arrive.

Tout le reste de ce document est la mise en forme de ces cinq points par son auteur.

## Ordre de construction

Le ménage passe en premier, alors qu'il était annoncé en dernier. Tant que le moteur mêle recettes
de l'application et plats extérieurs, un plat retenu ou un favori devrait exister sous deux formes
— avec adresse interne, ou sans. Une fois le catalogue extérieur retiré, toute proposition est une
recette, identifiée par son slug, et les quatre étapes suivantes s'écrivent une seule fois.

Chaque étape laisse le dépôt vert (`bun run check`, `typecheck`, `test`, `build:web`,
`verifie:export`) et se livre par son propre commit ou groupe de commits.

---

## Étape 1 — Le ménage

### Retirer le catalogue extérieur

Les 76 plats renvoyant vers Marmiton et Femme Actuelle (`CATALOGUE` dans
`packages/core/src/recipes.ts`) ne servent plus : un test vérifie déjà qu'aucun n'apparaît sur
trente-six profils. Ils partent, avec tout ce qui n'existait que pour eux :

- les types `Source`, `SourceExterne`, les adresses de recherche, le champ `url` ;
- l'arbitrage entre maison et extérieur dans le tirage (`maisonDAbord`, `maisonEnDernier`, la
  réserve de recettes « comptées ») ;
- `expo-web-browser` : l'import dans `RecipesCard`, la dépendance d'`apps/app`, l'entrée de
  `app.config.js`. C'est un module natif en moins ; le prochain `prebuild` le retire des binaires ;
- la phrase « une recherche sur un site de cuisine vient compléter », l'icône de lien sortant si
  plus rien ne l'emploie, la distinction visuelle « Recette de l'application » ;
- les tests qui ne parlaient que de cela (`suggestions.test.ts` : « aucune proposition ne renvoie
  vers un site extérieur », « aucune recette ne double un plat du catalogue extérieur »).

Le moteur reçoit désormais le catalogue en paramètre obligatoire — il ne peut toujours pas
l'importer, `packages/content` dépendant de lui. Une proposition porte toujours un `slug`.

Ce que les garde-fous deviennent : le plancher de densité, la règle de variété en deux passes et le
plafond de deux portions restent tels quels.

**Dans quoi l'on tire, une fois l'extérieur parti.** Le comportement d'aujourd'hui, tel qu'un
utilisateur le voit, est conservé — c'est celui des recettes de l'application, les seules qui
sortent déjà :

- *en déficit* (sèche, recomposition) : les recettes qui tiennent le plancher de densité ; s'il en
  reste moins de huit après les filtres, les denses d'abord, complétées par les mieux classées
  jusqu'à huit. Inchangé ;
- *hors déficit* (maintien, prise de masse) : toutes les recettes qui passent les filtres. La coupe
  à « la meilleure moitié du classement » ne s'appliquait déjà pas aux recettes de l'application —
  elles y entraient « quoi qu'il arrive » — et disparaît donc avec le catalogue qu'elle triait.
  L'objectif continue d'agir par les portions et par le manque annoncé.

Les tests du moteur sont à deux endroits : `packages/core/src/plan.test.ts` (« recettes
proposées ») et `packages/content/src/suggestions.test.ts`. Ceux du métier s'appuient aujourd'hui
sur le catalogue extérieur, faute de pouvoir importer le contenu : ils reçoivent un petit catalogue
d'essai écrit dans le test. Ceux qui ne décrivaient que la cohabitation des deux sources
disparaissent (« une recette de l'application est toujours la première proposition », « sans
catalogue maison, les propositions restent celles d'avant », « en prise de masse, les recettes
retenues sont les plus caloriques », « le catalogue ne contient que des liens https ») ; les autres
sont réécrits et doivent passer.

**Les propositions changent d'un jour à l'autre.** Le tirage est aujourd'hui semé par le profil
seul : même profil, mêmes deux plats par repas, indéfiniment. Avec un menu qui repart chaque matin,
ce serait reproposer chaque matin la même chose. Le jour entre donc dans la graine — mêmes
propositions tout au long d'une journée, d'autres le lendemain. Le pré-rendu n'en souffre pas :
« Manger » n'a pas de profil à la compilation, donc pas de propositions dans le fichier livré. Le
moteur reçoit la date en paramètre, comme le reste du métier reçoit `now`.

**Un repas peut désormais manquer de propositions**, puisque plus rien ne comble. Le moteur rend
alors moins de deux plats, voire aucun, et l'écran le dit en une phrase (copie dans le métier) :
« Aucune de nos recettes ne passe vos filtres pour ce repas. » avec de quoi retirer un filtre juste
au-dessus. Jamais un repas vide sans explication.

### « Sans laitages »

Cinquième filtre, clé `laitier`, libellé « Sans laitages », qui écarte l'ingrédient `laitier`. Il
rejoint `EXCLUSIONS`, donc les deux écrans qui les lisent — « Manger » et le catalogue — sans autre
travail. Un profil enregistré se relit sans changement de version : `lireExclusions` ignore déjà ce
qu'il ne connaît pas, et un profil ancien n'a simplement pas ce filtre.

Ce que le catalogue couvre, mesuré : 34 plats et 4 petits-déjeuners sans laitage ; **aucun
petit-déjeuner sans laitage ni œuf**. Pour cette combinaison, le petit-déjeuner affichera la phrase
ci-dessus. C'est assumé tant que de nouvelles recettes ne sont pas écrites ; le test de couverture
du catalogue (« chaque filtre d'ingrédients reste couvert ») consigne cette exception nommément
plutôt que de l'ignorer, pour qu'elle disparaisse le jour où le catalogue la comble.

### Les déclarations `contient` se vérifient

`steak-hache-et-puree-de-brocolis` contient du parmesan et du beurre sans déclarer `laitier`. À
corriger, et à empêcher : un test dans `packages/content` relit les ingrédients des soixante-deux
recettes à la recherche de mots qui trahissent un laitage, un œuf, du poisson, du porc ou une
viande, et échoue si la déclaration manque. Les faux amis (« lait de coco », « beurre de
cacahuète », « bœuf » qui contient « œuf ») tiennent dans une liste d'exceptions courte, sur le
modèle de `descriptions.test.ts`.

---

## Étape 2 — La fiche dit la part de son lecteur

Sur la fiche d'une recette, entre les repères (durées, valeurs par portion) et l'atelier, une carte :

```
Votre part
Pour votre déjeuner : 1,5 portion
690 kcal sur environ 735 · 52 g de protéines
Il manquera 45 kcal… (seulement au-delà du seuil déjà en vigueur)

( Déjeuner )  ( Dîner )            ← seulement pour un plat
```

- **Quel repas.** Une recette du matin vaut pour le petit-déjeuner. Un plat vaut pour le déjeuner ou
  le dîner, dont les budgets diffèrent : deux pastilles permettent de passer de l'un à l'autre. La
  fiche ouverte depuis « Manger » arrive sur le bon repas, porté par l'adresse
  (`/recettes/<slug>?repas=soir`). Sans indication, c'est le déjeuner.
- **Le calcul est celui de « Manger »**, pas un second : mêmes parts de la journée, même arrondi au
  demi, même plafond de deux portions, même seuil en dessous duquel on ne parle pas d'un manque.
  Une fonction du métier le donne pour une recette, un profil et un repas ; « Manger » et la fiche
  l'appellent toutes deux.
- **Sans profil**, la carte invite : une phrase et un lien vers la saisie, dans la forme des états
  vides existants (`CalculPrompt`, `ETAT_VIDE`). C'est ce que contient le HTML livré, et c'est un
  chemin de plus du site vers l'application.
- **Le paramètre `repas` ne change ni le canonique ni le contenu pré-rendu.** Il n'agit qu'après
  l'hydratation.

**Le sélecteur de portions** devient « Combien de portions ? » (il demandait « pour combien de
personnes ? », ce qui ne se dit pas d'une portion et demie). Il démarre sur le nombre de la
recette ; si la part du lecteur le dépasse — une recette pour une personne, une part d'une portion
et demie —, il démarre sur la part. Les boutons continuent d'avancer par portions entières.

Pas de `Bloc` sur la fiche : la carte est une `Card`. La fiche n'a pas de chiffre unique à donner.

---

## Étape 3 — Le menu du jour

La carte « Des recettes pour ces repères » de « Manger » devient le menu. Pour chaque repas, deux
propositions comme aujourd'hui, chacune avec deux gestes : **Choisir** et **Changer**.

```
Déjeuner                         environ 735 kcal
┌──────────────────────────────────────────────┐
│ Chili con carne                              │
│ 1,5 portion · 690 kcal · 52 g de protéines   │
│ [ Choisir ]   [ Changer ]                    │
└──────────────────────────────────────────────┘
┌──────────────────────────────────────────────┐
│ Dahl de lentilles corail …                   │
```

Une fois un plat choisi, le repas ne montre plus que lui :

```
Déjeuner                         environ 735 kcal
┌──────────────────────────────────────────────┐
│ ✓ Au menu · Chili con carne                  │
│ 1,5 portion · 690 kcal · 52 g de protéines   │
│ [ Changer d'avis ]                           │
└──────────────────────────────────────────────┘

Votre menu : 1 420 kcal sur 2 100, 96 g de protéines sur 140.
Il reste le dîner à choisir.
[ Mettre ces plats sur la liste de courses ]      ← étape 5
```

Les règles :

- **Un plat par repas, au plus.** « Changer d'avis » le libère et les propositions reviennent.
- **On peut aussi choisir depuis la fiche.** Sous « Votre part », un bouton « Mettre au menu de ce
  déjeuner » (le repas est celui des pastilles), qui devient « Au menu de ce déjeuner · retirer ».
  Sans lui, on ne pourrait retenir que l'un des deux plats tirés. Il remplace le plat déjà retenu
  pour ce repas, s'il y en a un.
- **Un choix est celui de l'utilisateur, pas une proposition.** Le plancher de densité et la règle
  de variété gardent ce que l'application *propose* ; ils n'interdisent pas ce qu'on *choisit*. Un
  plat retenu reste donc au menu même s'il n'aurait pas été proposé, et après un changement
  d'objectif. Seuls trois cas le libèrent : un filtre d'ingrédients qui l'écarte, une recette
  disparue, un moment qui ne correspond pas au repas (un porridge au dîner ne se lit pas).
- **« Changer » reste le geste d'une visite** : ses décalages ne sont pas enregistrés.
- **Le choix vaut pour la journée.** Il est enregistré avec sa date ; relu un autre jour, il ne
  compte plus, et le menu repart des propositions. Rien n'est gardé des jours passés.
- **Les propositions tiennent compte de ce qui est choisi** : l'ingrédient dominant d'un plat
  retenu est tenu pour déjà servi, et le plat n'est pas reproposé ailleurs.
- **Un filtre l'emporte sur un choix.** Cocher « sans poisson » libère le saumon retenu.
- **Le total est une phrase**, face au repère de calories et au repère de protéines de la page
  (`metrics.target`, les grammes de `buildMacros`), suivie de ce qu'il reste à choisir, ou, menu
  complet, de la phrase existante sur la collation. Aucune jauge.
- **Ouvrir un plat** mène à sa fiche avec le repas dans l'adresse (étape 2).
- La phrase d'introduction de la carte est réécrite pour dire les deux gestes.

Les repas reçoivent un identifiant stable (`matin`, `midi`, `soir`) : aujourd'hui ils ne sont
désignés que par leur libellé affiché, ce qui ne se persiste pas.

---

## Étape 4 — Les favoris

- **Sur la fiche**, un bouton près du titre : « Garder cette recette » / « Gardée », qui se défait
  du même geste. Un état, pas une action : `accessibilityRole="switch"` ou équivalent, annoncé.
- **Dans le catalogue**, les recettes gardées passent en tête de la grille, quel que soit le
  classement choisi, et portent une marque. Une pastille « Mes recettes » dans les filtres ne montre
  qu'elles ; elle n'apparaît que s'il y en a. La carte du catalogue est un lien entier : la marque
  n'y est pas un bouton — un contrôle dans un lien est du HTML invalide, et le dépôt s'est déjà fait
  prendre.
- **Dans les propositions de « Manger »**, à garde-fous égaux, une recette gardée passe devant une
  qui ne l'est pas : parmi les recettes dans lesquelles on tire (voir l'étape 1), les favoris
  viennent en tête, et la règle de variété s'applique ensuite comme à toute autre. Le tirage reste
  un tirage : entre plusieurs favoris, l'ordre est celui du mélange du jour.
- **Le pré-rendu n'en sait rien** : le catalogue livré est celui d'aujourd'hui, dans son ordre.

« Mes recettes en tête du catalogue » est rendu par ce classement et cette pastille plutôt que par
une rubrique à part : une rubrique doublerait les cartes et demanderait de revoir les niveaux de
titres que la CI contrôle.

---

## Étape 5 — La liste de courses

Une page, `/recettes/courses`, dans la section « Recettes » de la barre. On y arrive depuis le
catalogue (un lien en tête, qui dit le nombre de plats quand il y en a), depuis une fiche et depuis
le menu. Non indexée, absente du sitemap, comme `/aujourdhui` : elle n'a de contenu que pour qui l'a
remplie.

```
Liste de courses
3 plats · 14 articles

Chili con carne · 4 portions            [ retirer ]
Dahl de lentilles corail · 2 portions   [ retirer ]
Porridge à l'avoine · 1 portion         [ retirer ]

☐ 600 g de bœuf haché à 5 %             chili con carne
☐ 3 oignons                             chili con carne, dahl
☑ 5 gousses d'ail                       chili con carne, dahl
…
Assaisonnements, et ce qui ne se compte pas
☐ Sel   ☐ Poivre   ☐ Le jus d'un citron

[ Partager la liste ]   [ Vider la liste ]
```

**Ce qui l'alimente.** Sur une fiche, « Ajouter à la liste de courses » y met la recette avec le
nombre de portions réglé dans le sélecteur. Sur « Manger », « Mettre ces plats sur la liste de
courses » y met les plats du menu ; un plat y entre pour le nombre de portions de sa recette, pas
pour la part d'un seul repas — on cuisine un chili pour quatre même quand on en mange une portion et
demie —, relevé à la part si elle le dépasse. Ajouter un plat déjà présent remplace ses portions.

**L'addition** est une fonction pure du métier, à côté de `quantites.ts` dont elle reprend la
lecture des nombres et l'écriture des quantités :

- une ligne se lit en quantité, unité et nom quand elle commence par un nombre ;
- deux lignes fusionnent si leur nom mis à plat est le même **et** leur unité de la même famille :
  masses entre elles (g, kg), volumes entre eux (ml, cl, l), cuillères à soupe entre elles,
  cuillères à café entre elles, et les choses qui se comptent (« 2 oignons » et « 1 oignon ») ;
- les précisions entre parenthèses et après une virgule (« (poids cru) », « , en lanières fines »)
  ne font pas partie du nom ; elles restent affichées quand la ligne n'a fusionné avec aucune autre ;
- une ligne sans nombre en tête ne s'additionne pas. « Sel, poivre, thym » se découpe en trois
  articles ; chaque article n'apparaît qu'une fois ; « Le jus d'un demi-citron » reste tel quel ;
- dans le doute, deux lignes restent deux lignes.

Chaque article dit de quelles recettes il vient. L'ordre : ce qui se compte, par ordre
alphabétique, puis les assaisonnements.

Un test parcourt les 477 lignes du catalogue réel : chacune doit être soit lue en quantité, unité
et nom, soit reconnue comme une ligne sans quantité — aucune ne tombe entre les deux sans qu'on
l'ait décidé.

**Cocher.** Une coche est gardée d'une visite à l'autre. Elle tombe si la quantité de l'article
change après coup : on a coché « 2 oignons », un plat ajouté en demande trois, il faut y retourner.

**Partager.** La liste part en texte brut — un article par ligne, les cochés omis — par un
adaptateur de plateforme dans `apps/app/src/lib/` : la feuille de partage en natif (`Share`, déjà
employé pour la sauvegarde, aucun module à ajouter) ; sur le web, le partage du navigateur quand il
existe, sinon une copie dans le presse-papiers, confirmée à l'écran.

**Vider** demande confirmation, par le moyen que l'écran des données emploie déjà pour « Tout
effacer ».

**Vide**, la page dit comment la remplir et mène au catalogue.

Aucun slug de recette ne peut valoir `courses` : la compilation des recettes le refuse.

---

## Ce qui est enregistré

Trois clés nouvelles, chacune versionnée par un champ `v` comme les existantes, lues avec la même
tolérance — ce qui ne se comprend pas est ignoré élément par élément, jamais en bloc quand on peut
l'éviter :

| Clé | Contenu | Sauvegarde JSON | « Tout effacer » |
|---|---|---|---|
| `vitae.v1.favoris` | une liste de slugs, sur le modèle de `vitae.v1.lu` | oui, champ facultatif `favoris`, sans faire monter la version (précédent : `lu`) | effacée |
| `vitae.v1.menu` | le jour, et un slug par repas | non : il ne vaut que jusqu'au soir | effacée |
| `vitae.v1.courses` | les plats et leurs portions, les articles cochés avec la quantité cochée | non : une liste de courses se refait | effacée |

Les favoris s'effacent avec le reste parce qu'ils disent un régime ; c'est ce que le bouton promet.

Les écritures suivent `donnees.ts` : relire avant de modifier, rendre si l'écriture a abouti, et
afficher ce qui est réellement enregistré. Le fournisseur du profil reste le point de passage unique
vers les données persistées, et un changement venu d'un autre onglet se reflète ici aussi
(`concerneLesDonnees`). Une écriture refusée par le stockage ne casse rien : l'état vaut pour la
session, comme partout ailleurs.

## Contraintes du dépôt qui pèsent ici

- Le métier reste sans plateforme ; tout calcul et toute copie de ce document vivent dans
  `packages/core`, écrits par les tests d'abord. Les textes sont en français et vouvoient.
- Aucun test `Platform.OS` : le partage de la liste passe par une paire `.ts` / `.web.ts`.
- La navigation garde un seul niveau : pas d'entrée nouvelle dans la barre, pas d'onglets.
- Une route déclare ses balises deux fois depuis un seul objet (`generateMetadata` et `<Seo>`).
- Un lien est un `<Link asChild>`, un titre passe par `Titre` avec son rang.
- Une couleur ne va jamais sans son encre : la marque du favori et l'état « au menu » prennent des
  couples déjà mesurés par `tokens.test.ts`.
- Les fichiers engendrés ne se modifient pas à la main.
- Les commentaires disent pourquoi ; ceux que ce chantier rend faux se corrigent dans le même
  commit. L'en-tête de `recipes.ts`, qui justifie encore les liens de recherche, en est le premier.
- `docs/architecture.md`, `docs/design.md` et `docs/ROADMAP.md` suivent : la feuille de route
  annonce encore des photos à prendre et un catalogue extérieur à retirer un jour.

## Tranché par l'auteur du document, à corriger si besoin

- Le ménage d'abord, pour la raison dite plus haut.
- « Sans laitages » arrive sans nouvelle recette ; le petit-déjeuner sans laitage ni œuf affiche une
  phrase honnête plutôt qu'un plat.
- Le menu ne dure qu'un jour et ne laisse pas de trace.
- Les propositions changent chaque jour : le jour entre dans la graine du tirage.
- On peut mettre un plat au menu depuis sa fiche, et un plat choisi n'est pas soumis aux garde-fous
  des propositions — seulement aux filtres.
- Hors déficit, toutes les recettes qui passent les filtres sont proposables, comme aujourd'hui.
- Le favori se pose sur la fiche, pas sur la carte du catalogue.
- « Mes recettes » est un classement et une pastille, pas une rubrique.
- La liste de courses compte les portions de la recette, pas la part d'un repas.
- Ni le menu ni la liste ne partent dans la sauvegarde ; les favoris, si.
- « Tout effacer » efface aussi favoris, menu et liste.
- Le sélecteur de la fiche s'intitule « Combien de portions ? ».
- Rien ne change sur « Aujourd'hui » : la carte « Manger » y garde son chiffre de protéines.

## Laissé à qui construit

Le découpage en modules et en composants, les noms, la forme exacte des valeurs enregistrées, la
place précise des boutons, le dessin de la marque du favori, la mise en page sur grand écran, les
listes de mots du test des déclarations, et la formulation fine des phrases tant qu'elles disent ce
que ce document leur fait dire.
