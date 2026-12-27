# Design : l'identité « Solaire » et le parcours

Ce document décrit l'interface telle qu'elle est : comment on s'y déplace, à quoi elle ressemble,
et les règles qui la tiennent. Ce qu'elle était avant est dans
[historique/refonte-cadran.md](historique/refonte-cadran.md).

## Le parcours : un écran d'arrivée, quatre pages, une barre

L'application avait deux niveaux de navigation — quatre sections en bas, quatre onglets en haut
pour les écrans de résultats — et « Bouger » en ajoutait un troisième. Huit libellés de même rang
à l'écran : rien ne disait par où commencer.

Elle a désormais **un seul niveau**, et un point de départ.

| | |
|---|---|
| **Aujourd'hui** (`/aujourdhui`) | L'écran sur lequel l'application s'ouvre, toujours. Le repère du jour — combien manger —, trois cartes et une ligne qui ouvrent les pages de détail. |
| **Manger** (`/alimentation`) | Le repère, l'objectif, la fourchette, la répartition, et le menu du jour : deux recettes proposées par repas, celle qu'on choisit — gardée pour la journée —, et le total de ce qui est choisi face au repère, dit en une phrase. |
| **Recettes** (`/recettes`) | Le catalogue, sa recherche et ses filtres. Les recettes gardées passent en tête, « Mes recettes » ne montre qu'elles ; quand la liste de courses n'est pas vide, un lien y mène avec son compte. |
| **Une recette** (`/recettes/<slug>`) | La fiche. « Garder », puis « Votre part » — combien de portions pour le déjeuner ou le dîner, et le geste qui met le plat au menu —, le sélecteur de portions et l'ajout à la liste de courses, les ingrédients et les étapes à cocher. |
| **Liste de courses** (`/recettes/courses`) | Les plats qu'on va cuisiner, puis ce qu'il faut prendre, à cocher ; ce qui ne se compte pas à part. Partager, vider. Hors des index : elle vit sur l'appareil. |
| **Bouger** (`/bouger`) | Le partage du mouvement, puis les deux leviers l'un sous l'autre : le quotidien, les séances. |
| **Mon poids** (`/poids`) | La dernière pesée, la tendance, le poids visé, la projection. |
| **D'où viennent mes chiffres** (`/metabolisme`) | La dépense poste par poste, et l'IMC. |

La barre du bas a quatre entrées — Aujourd'hui, Recettes, Comprendre, Profil — et reste allumée sur
« Aujourd'hui » quand une page de détail est ouverte, comme elle reste sur « Recettes » quand une
fiche l'est.

Une page de détail a toujours la même charpente (`PageDetail`) : le retour vers « Aujourd'hui », le
titre, sur quoi les chiffres sont calculés, le contenu, un encart pédagogique au plus, **la page
suivante**, puis le rappel que ce sont des estimations. On peut donc lire les quatre à la suite
sans repasser par le point de départ ; la dernière y ramène.

Trois règles, toutes écrites et testées dans `packages/core` :

- **L'ordre des pages est celui d'une journée**, pas celui d'une explication : manger, bouger, le
  poids, puis d'où sortent les chiffres (`PAGES_DETAIL`, `pageSuivante`). Le cours garde l'ordre de
  l'explication.
- **L'arrivée ne varie pas.** L'application s'ouvrait sur un écran différent selon ce qui avait
  changé ; une arrivée variable ne s'apprend pas. Ce qui varie est ce que « Aujourd'hui »
  souligne, et il n'en souligne qu'un : l'appel à se peser quand la dernière pesée a plus d'une
  semaine, sinon la mention « Vos chiffres ont changé » après une modification du profil, sinon
  rien (`appelDuJour`).
- **« Aujourd'hui » ne promet rien que l'application ignore.** La carte « Bouger » dit un nombre de
  séances par semaine, jamais « la séance du jour » : les jours du programme sont des exemples de
  placement, pas un agenda (`resumeDuJour`).

Sur le site, `/` reste la page de présentation, pré-rendue et indexée ; elle propose « Reprendre »
à qui a déjà un profil. `/aujourdhui` est en `noindex` et hors du sitemap : elle n'a de contenu que
pour qui a un profil, et un profil ne quitte jamais l'appareil. Les adresses des quatre pages de
détail, leurs titres et leurs descriptions n'ont pas changé.

Au-dessus de 700 points (`NAV_BREAKPOINT`), la barre du bas passe dans un en-tête avec la marque,
et une page de détail se met en deux colonnes : la réponse à gauche, le détail à droite. Sur un
téléphone il n'y a pas d'en-tête du tout — chaque écran commence par son titre.

## L'identité

Un fond crème, trois aplats — tomate, soleil, sauge — et un vert forêt pour ce qui compte le plus.
Des formes rondes, pas de bordure, pas d'ombre : c'est la couleur qui détache une carte du fond.

| Rôle | Clair | Soir |
|---|---|---|
| Fond (`bg`) | `#fbf3e4` | `#111812` |
| Carte (`surface`) | `#fffdf8` | `#1a241b` |
| Encre (`text`) | `#1f2a1c` | `#f6eedd` |
| Bloc de réponse (`bloc`) | `#1f3d2b` | `#ffd166` |
| Tomate | `#ff5a36` | `#ff5a36` |
| Soleil | `#ffd166` | `#ffd166` |
| Sauge | `#cfe3c1` | `#2b4433` |

La palette entière est dans `packages/core/src/tokens.ts`, seule source : `bun run tokens` en tire
la feuille que Tailwind lit. Chaque aplat a **son encre** (`surTomate`, `surSoleil`, `surSauge`,
`surBloc`), et `tokens.test.ts` mesure le contraste de chaque couple texte / fond dans les deux
thèmes : 4,5:1 au minimum. Le blanc sur tomate n'y passe pas — l'encre du tomate est donc sombre.

**La police** est la Bricolage Grotesque, en trois coupes : 400 pour le texte, 600 pour les
libellés, 800 pour les titres et les chiffres. Rien sous 12 px, le texte courant à 15, les champs à
16 (en dessous, Safari iOS zoome à la saisie).

**Le soleil** — un disque tomate qui déborde du coin supérieur droit — est le signe de l'identité :
sur l'icône, sur les images de partage, et sur les deux écrans d'arrivée (« Aujourd'hui »,
l'accueil). Pas ailleurs : répété partout, il ne dirait plus « vous êtes au point de départ ».

## Les composants qui tiennent l'ensemble

- **`Bloc`** — le bloc de réponse : un aplat plein qui porte le plus grand chiffre de la page. Un
  par page, jamais deux. Quand le chiffre est la part d'un tout, une jauge le montre et une phrase
  donne le pourcentage en toutes lettres.
- **`TitreCarte`** — le titre d'une carte, en gras et en bas de casse : il se lit en parcourant
  l'écran du pouce. `Overline`, le petit surtitre en capitales, ne sert plus qu'à annoncer un
  groupe à l'intérieur d'une carte.
- **`Card`** — un aplat `surface` au rayon de 28 points. `Repliable` en est la version qui se
  déplie, avec un résumé qui suffit à décider de l'ouvrir.
- **`Button`** — une pilule. Plein pour l'action principale, bordé pour la seconde.
- **`Ligne`** — « libellé à gauche, valeur à droite », alignés sur la ligne de base.
- **`SuiteEcran`** — le pied d'une page de détail : la page suivante.
- **`EncartCours`** — l'encart pédagogique. Une seule forme quel que soit son déclencheur, et un
  seul par écran : c'est `encartDeLEcran`, dans le métier, qui choisit lequel.

Quatre règles valent pour tous :

1. **Le sens ne passe jamais par la couleur seule.** L'entrée courante de la barre a une pastille,
   une graisse et une couleur ; chaque carte de couleur a un titre et une icône.
2. **Un contenu replié reste dans le document** (`display: 'none'`, jamais un rendu conditionnel) :
   c'est ce qui le laisse dans le HTML livré aux moteurs de recherche.
3. **Rien de clinique n'est retiré pour faire de la place.** La refonte a déplacé et replié, elle
   n'a rien supprimé : la liste de ce qui doit rester atteignable est en annexe de la
   [spécification](superpowers/specs/2026-12-26-refonte-solaire-design.md).
4. **L'application n'est pas un compteur de calories.** Elle ne demande rien à saisir au quotidien
   et ne soustrait rien : un repère est toujours donné avec sa fourchette.

## Le cours, et pourquoi les explications ont quitté les écrans

Seize notions, quatre par écran de résultats, écrites dans `explainers.ts` et repliées en pied de
page. Elles étaient justes et personne ne les lisait. Trois raisons, dont deux structurelles :

- **elles n'avaient pas d'adresse.** Impossible d'y renvoyer depuis un avertissement, depuis un
  mot, ou depuis l'extérieur — une notion repliée n'existe que sur l'écran qui la porte ;
- **elles n'avaient pas d'ordre.** Quatre cartes indépendantes : rien ne disait que la cinquième
  notion suit la quatrième, alors qu'elles se lisent dans un ordre précis ;
- **rien ne retenait ce qui avait été lu**, donc l'application ne pouvait que tout reproposer.

Elles sont désormais **une route chacune**, sous `/comprendre`, et elles ont quitté les écrans de
résultats — qui finissent maintenant par le seul renvoi vers l'écran suivant (`SuiteEcran`). Ce que
le dépôt y gagne se mesure : seize pages pré-rendues dont le contenu est **entier sans profil**,
avec titre, description et canonique — aucun écran de résultats ne peut en dire autant de ses
chiffres, qui dépendent de l'appareil du visiteur. Rien n'a été rédigé pour autant : les textes
sont ceux d'`explainers.ts`, verbatim, et `cours.ts` ne fait que les aplatir, les numéroter et les
relier.

**Une notion se marque lue d'un bouton, pas à l'ouverture.** Ouvrir n'est pas lire : on ouvre pour
voir la longueur, on referme, on y revient. Marquer à l'affichage aurait fait avancer le compteur
sans que rien ne soit lu, ce qui vide de sens le « 5 sur 16 » et le bouton « Reprendre ».

#### L'encart pédagogique : une seule forme, trois déclencheurs

C'est le point de `EncartCours`. Qu'il apparaisse parce que votre fourchette a été relevée, parce
que votre rythme diverge du plan, ou simplement parce qu'il reste des notions à lire, il a
**exactement le même aspect** : fond `surface2`, pastille ronde portant un « i », surtitre
« Comprendre », numéro de notion, titre, résumé, puis un bouton bordé « Lire (1 min) ». On
reconnaît au premier coup d'œil un bloc qui explique — et qui ne demande rien.

Ce qui change est la **ligne de contexte**, qui dit pourquoi il est là : « Parce que votre minimum
a été relevé », « La suite de votre lecture ». Elle vit dans le métier (`CONTEXTE_PAR_DRAPEAU`).

**Un seul par écran, sans exception.** Deux blocs de même forme l'un sous l'autre cessent d'être
des exceptions et deviennent un décor : on apprend à les sauter en trois visites. C'est
`encartDeLEcran` qui tranche — dans le métier, donc testable sans écran : un drapeau levé d'abord,
la suite du cours à défaut, rien une fois les seize lues. Une notion déjà lue ne rejoue pas son
drapeau.

La table des drapeaux (`NOTION_PAR_DRAPEAU`) n'invente rien : fourchette relevée, protéines
calculées sur un poids de référence, rythme inhabituel, tendance qui s'écarte du plan, poids
périmé, IMC hors norme, quotidien saturé. Chacune de ces situations est déjà calculée quelque part
pour être affichée ailleurs.

**L'avertissement ambre n'est pas un encart.** Le bandeau `warnBg` d'« Ce que je mange » dit ce que
le calcul a fait ; l'encart gris propose de comprendre pourquoi. Deux registres, deux traitements :
l'un alerte, l'autre enseigne. Les confondre mettrait sur le même plan une correction subie et une
lecture facultative.

**Ce qui est lu vit sous `vitae.v1.lu`**, une liste de slugs et rien d'autre : ni date, ni durée, ni
compteur d'ouvertures, qui seraient de la mesure d'audience. Un slug est donc une adresse publique
et une clé de progression à la fois — c'est pourquoi il doit survivre à une reformulation du titre,
et pourquoi `cours.test.ts` vérifie qu'aucun ne se répète.

`vitae.v1.lu` n'est pas effacé par « Tout effacer » : ce n'est pas une donnée personnelle, c'est une
lecture, et repartir de la première notion parce qu'on a corrigé son poids n'aurait aucun sens.

## Le mouvement

Les durées vivent dans `@vitae/core/tokens` (`MOTION`), avec les couleurs. Une échelle plutôt que
des valeurs au cas par cas : c'est ce qui fait qu'une application paraît réglée plutôt qu'animée.

Quatre mouvements, et un seul porte du sens :

- **Le compteur.** Quand un chiffre change parce que le profil a changé, il monte jusqu'à sa
  nouvelle valeur. C'est la seule animation qui dit quelque chose : que le calcul vient d'être
  refait pour vous. Affiché sec, le même nombre passe inaperçu.
- **La cascade d'arrivée** (`Apparition`) : les cartes se posent de haut en bas, décalées de 60 ms.
  Sur un écran qui en empile huit, cela donne un ordre de lecture qu'une arrivée simultanée ne
  donne pas. Le décalage est plafonné, sinon le rythme devient de l'attente.
- **Le repli** : la carte anime sa hauteur, le chevron pivote d'un demi-tour.
- **Les transitions d'écran**, rendues par le système et non par le fil JavaScript.

Quatre pièges rencontrés, et qui se reproduiront :

- **`entering` de Reanimated sort l'élément du flux sur le web** : les blocs suivants remontent et
  se superposent au titre. Les arrivées n'animent donc que l'opacité et une translation, deux
  propriétés qui ne touchent jamais à la mise en page.
- **Uniwind ignore `className` sur un `Animated.View`** — une carte animée perd sa bordure et son
  fond, sans la moindre erreur. D'où `VueAnimee`, enveloppée une fois avec `withUniwind`.
- **Un texte ne rétrécit pas de lui-même**, ni en natif ni sur le site. Dans une ligne `flex-row`,
  un libellé qui peut être long porte `shrink`, sinon il pousse ses voisins hors de l'écran.
- **`useMotionReduite` n'est pas une préférence esthétique.** Les animations d'entrée déclenchent
  des vertiges chez les personnes sensibles, et les trois systèmes exposent un réglage. Quand il est
  actif, on **supprime** le mouvement, on ne le ralentit pas : un fondu lent reste un mouvement.

## Expliquer sans faire un mur : la fiche

Les écrans portent beaucoup de matière — c'est voulu, on y apprend des choses — mais tout déplier
d'un bloc revient à ne rien donner à lire. C'est le motif de `Fiche`, et il s'applique partout où
l'application explique quelque chose :

```
┌──────────────────────────────────────┐
│ ▲  Prendre les escaliers  ≈ 110 kcal │   la ligne courte : sujet, ordre de
│    Réparti sur la journée, à la      │   grandeur, une phrase. Elle suffit
│    place de l'ascenseur.             │   à décider dans la plupart des cas
│    ⓘ En savoir plus                  │
└──────────────────────────────────────┘
              ↓ appui
       feuille (natif) / dépli (web)
       Pourquoi ça marche · Comment s'y prendre
```

Deux choses le font tenir, et aucune n'est cosmétique :

- **Le résumé d'une ligne est obligatoire.** Sans lui, une ligne repliée annonce un *sujet* et non
  une *réponse* : on ouvre les quatre, ou aucun. C'est la différence entre un parcours et un pavé
  caché — lequel est pire qu'un pavé visible.
- **Le détail s'ouvre par-dessus la page, et non dedans** (en natif) : on lit, on referme, et la
  liste est exactement là où on l'avait laissée. Une carte dépliée, elle, repousse tout le reste
  vers le bas.

`Fiche.tsx` monte une feuille depuis le bas — le bord que le pouce atteint. `Fiche.web.tsx` déplie
sur place, parce qu'une feuille n'existe qu'à l'ouverture : son texte ne serait pas dans le HTML
livré, et c'est justement ce texte-là que lit un moteur de recherche sur des pages dont les chiffres
dépendent de l'appareil. Les deux fichiers partagent `FicheContenu.tsx`, pour que la fiche du
téléphone et celle du site ne puissent pas diverger.

`Repliable` reste, et n'est pas interchangeable : c'est une carte qui se plie, plusieurs pouvant
être ouvertes ensemble. C'est de la **consultation** — on compare deux séances, on ouvre celle du
jour — là où la fiche est de l'**explication**. Son résumé (« Haut du corps · 40 min · 5 exercices »)
doit suffire à décider sans ouvrir ; une carte dont le résumé n'apprend rien n'a pas à être repliée.

Dans tous les cas le contenu fermé reste dans le document (`display: 'none'`, jamais un rendu
conditionnel) : c'est lui qui donne à lire quelque chose à un moteur de recherche sur des pages dont
les chiffres dépendent de l'appareil.

## Les réglages, et pourquoi ils n'étaient nulle part

L'application n'avait pas d'écran de réglages, et ses trois réglages vivaient donc là où ils avaient
été écrits : les rappels au milieu de « Bouger », la sauvegarde au bas du profil, le thème dans un
coin de l'en-tête. Chacun se défendait à l'endroit où il était — et aucun ne se retrouvait. Un
réglage a ceci de particulier qu'on y **revient** : la première fois on tombe dessus, les suivantes
on le cherche, et on le cherche dans les réglages.

`/reglages` s'ouvre depuis le profil, avec la confidentialité : c'est là qu'on cherche un réglage, et
une cinquième entrée dans la barre aurait rétréci les quatre autres pour une page qu'on ouvre trois
fois par an. L'apparence — le réglage qu'on change le plus souvent — est sur le profil lui-même.

Ce que cet écran **ne prend pas** : le profil. Poids, taille, âge et objectif ne sont pas des
préférences, ce sont les données du calcul — ils restent avec le formulaire qui les édite.
