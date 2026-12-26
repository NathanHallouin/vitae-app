# Refonte « Solaire » : conception

26 décembre 2026. Trois chantiers, dans cet ordre : l'interface, le ménage, la documentation.

## Intention

Aujourd'hui on se perd. La navigation a trois étages — une barre du bas, quatre onglets dans « Mes
chiffres », deux sous-onglets dans « Bouger » — et aucun écran ne dit « voici votre situation, voici
la suite ». L'application est juste, mais elle se lit comme un dossier.

Le but : qu'une personne qui n'y connaît rien comprenne en une minute ce que valent ses chiffres et
quoi en faire, dans une application qu'on a plaisir à rouvrir sur son téléphone. Et que le dépôt se
présente aussi clairement que l'application.

## Buts

- **Un parcours lisible.** Un écran d'ensemble, trois chemins qui en partent, jamais plus d'un
  niveau de navigation permanent.
- **Une direction artistique neuve**, « Solaire », choisie sur maquette par l'utilisateur parmi
  sept propositions. Elle ne doit rien garder de l'identité actuelle (indigo, cadran, Space
  Grotesk).
- **Belle d'abord sur mobile**, de 320 à 430 px de large. Le grand écran suit, sans être le sujet.
- **Un dépôt propre** : rien de ce que la refonte rend inutile ne reste, et le README parle de
  l'application.

## Ce qui ne change pas

- **Les calculs.** `packages/core/src/calc.ts`, `suivi.ts`, `training.ts`, `neat.ts`,
  `nutrition.ts`, `recipes.ts` et leurs tests ne sont pas touchés, sauf pour y ajouter une fonction
  de présentation testée.
- **Les formats enregistrés.** `PROFILE_VERSION`, `SUIVI_VERSION` et le format de sauvegarde restent
  tels quels : un profil existant se rouvre sans rien perdre.
- **Le contenu.** Les recettes, les seize notions du cours, les textes juridiques.
- **Les règles du dépôt** qui ne parlent pas d'interface : métier sans plateforme, textes en
  français dans `packages/core`, paires `.web.ts`, fichiers engendrés, site lisible sans
  JavaScript, balises déclarées deux fois depuis un seul objet.

## Ce qu'il ne faut surtout pas faire

- **Perdre une information clinique.** Chaque chiffre, chaque avertissement et chaque phrase
  d'explication affichés aujourd'hui reste atteignable en deux gestes au plus depuis
  « Aujourd'hui ». La liste de contrôle est en annexe ; elle se vérifie à la fin.
- **Laisser croire à un compteur de calories.** Le chiffre d'accueil est un repère quotidien, pas un
  reste à consommer. Aucune barre ne se « remplit » au fil de la journée, rien ne suggère qu'on
  saisit ses repas.
- **Faire porter le sens à la couleur seule.** Un avertissement reste une phrase.
- **Dégrader le référencement.** Les adresses indexées aujourd'hui restent, avec leur titre, leur
  description et leur contenu pré-rendu.

## Les approches envisagées

**Pour le parcours :**

1. *Garder les quatre onglets et les redessiner.* Le moins de travail, mais ne répond pas au
   problème : on ne saurait toujours pas où aller.
2. *Une seule longue page.* Aucune navigation à apprendre, mais quinze cartes à la suite : c'est le
   mur qu'on cherche à abattre.
3. **Un écran d'ensemble et trois pages de détail.** Retenue par l'utilisateur. L'ensemble dit quoi
   faire, chaque détail tient en une page qu'on fait défiler, sans onglets.

**Pour le style :** trois variations de l'identité actuelle, refusées (« ça ressemble à ce qui était
déjà fait »), puis quatre directions neuves — Solaire, Nuit, Herbier, Pop. **Solaire retenue.**
La maquette de référence est
`.superpowers/brainstorm/2340949-1798311732/content/directions-visuelles-v2.html`, premier
téléphone.

## Le parcours

### Les adresses

| Adresse | Écran | Rôle |
|---|---|---|
| `/` | Présentation | Inchangé dans son rôle : page d'entrée du site, pré-rendue. Redessinée. |
| `/aujourdhui` | **Aujourd'hui** | Nouveau. L'écran sur lequel l'application s'ouvre dès qu'un profil existe. |
| `/alimentation` | Manger | Détail. |
| `/bouger` | Bouger | Détail. |
| `/poids` | Mon poids | Détail. |
| `/metabolisme` | D'où viennent mes chiffres | Détail : dépense, décomposition, IMC. |
| `/recettes`, `/recettes/[slug]` | Recettes | Redessinés. |
| `/comprendre`, `/comprendre/[slug]` | Comprendre | Redessinés. |
| `/profil`, `/reglages`, `/confidentialite` | Profil | Redessinés. |

Les quatre adresses de détail sont gardées telles quelles parce qu'elles sont indexées. Leur
`<title>` et leur description ne changent pas ; seuls les libellés visibles suivent les nouveaux
noms.
`/aujourdhui` n'a pas de contenu sans profil : elle sort avec `noindex` et hors du sitemap.

### La barre

Quatre entrées, un seul niveau : **Aujourd'hui · Recettes · Comprendre · Profil**. « Aujourd'hui »
reste allumée sur les quatre pages de détail. En bas sur téléphone, en haut à partir de
`NAV_BREAKPOINT`, comme aujourd'hui. `ResultTabs` et `SousOnglets` disparaissent.

Une page de détail porte en tête un retour « Aujourd'hui » et, en pied, un lien vers la page
suivante du parcours (Manger → Bouger → Mon poids → D'où viennent mes chiffres). Ce lien existe
déjà (`SuiteEcran`) ; il est conservé parce qu'il sert aussi de maillage pour les moteurs.

### L'ouverture

En natif, avec un profil, l'application s'ouvre **toujours** sur « Aujourd'hui ». La règle
`destinationAuDemarrage`, qui choisissait entre trois écrans, devient une règle de mise en avant :
elle dit quelle carte d'« Aujourd'hui » porte un appel (« Une semaine sans pesée », « Vos chiffres
ont changé »). Elle reste dans `packages/core`, testée.

Sur le site, `/` ne redirige toujours pas. Avec un profil, son bouton principal devient « Reprendre »
et mène à « Aujourd'hui ». Le site installé s'ouvre sur `/aujourdhui` (`start_url`), qui est
précachée.

Sans profil, « Aujourd'hui » et les pages de détail affichent l'invitation à répondre aux quatre
questions, comme aujourd'hui. Après l'enregistrement du profil, on arrive sur « Aujourd'hui ».

### Aujourd'hui

De haut en bas, et rien d'autre :

1. La date, et une phrase d'accueil.
2. **Le repère du jour** : « À manger aujourd'hui », le chiffre (`metrics.target`) en très grand,
   et la phrase de la fourchette (« Entre 1 810 et 2 050, ça marche »). Si la fourchette a été
   relevée, l'avertissement s'affiche ici aussi, en une ligne, avec le détail dans Manger.
3. **Trois cartes**, chacune ouvrant son détail :
   - *Manger* : les protéines du jour.
   - *Bouger* : le nombre de séances de la semaine et le repère de mouvement quotidien. **Pas de
     « séance du jour »** : le programme donne des jours à titre d'exemple (`PLACEMENTS`), et
     l'afficher comme un agenda prescrirait des jours que le calcul ne prescrit pas.
   - *Mon poids* : dernière pesée, cible, ancienneté ; un appel à se peser quand elle date.
4. Une ligne « D'où viennent ces chiffres » : la dépense quotidienne, vers `/metabolisme`.
5. L'encart pédagogique. Un seul, comme aujourd'hui : « Aujourd'hui » reçoit le drapeau le plus
   prioritaire parmi ceux des quatre pages de détail, dans l'ordre de priorité existant, et à
   défaut la progression de lecture. Chaque page de détail garde le sien.

Une seule carte porte un appel à la fois ; la pesée en retard passe avant. « Vos chiffres ont
changé » se dit sur le repère du jour, pas sur une carte.

Ce que montre chaque carte se calcule dans `packages/core` (une fonction `resumeDuJour`, testée),
pas dans le composant.

### Les pages de détail

Chacune s'ouvre sur sa réponse — un grand chiffre et une phrase — puis déroule ses sections dans
l'ordre où l'on se pose les questions. Pas d'onglets. Un bloc replié est permis pour ce qu'on
consulte rarement (changer d'objectif, l'historique des pesées, les jours du programme autres
qu'aujourd'hui), toujours caché par `display: 'none'`.

- **Manger** : le repère et la fourchette, la répartition en protéines, lipides, glucides, les
  recettes proposées, puis le choix de l'objectif.
- **Bouger** : le partage quotidien / séances en une carte, puis deux sections à la suite — « Au
  quotidien » (les gestes, le lien vers les rappels) et « Mes séances » (le programme ; la première
  séance ouverte, les autres repliées, sans les rattacher à un jour). Les deux cartes d'introduction actuelles fusionnent : le
  partage du mouvement et la répartition de l'écart se disent en une.
- **Mon poids** : la dernière pesée et le chemin parcouru, « Me peser », la courbe, la cible à
  choisir, la projection et le jugement sur le rythme, l'historique.
- **D'où viennent mes chiffres** : la dépense totale, sa décomposition, l'IMC et le poids santé.

## La direction artistique

### Ce qui la définit

- **Couleurs.** Fond crème, vert forêt pour les surfaces fortes et le texte, rouge tomate pour
  l'accent, jaune et vert sauge en appui. Valeurs de départ, celles de la maquette : crème
  `#fbf3e4`, forêt `#1f3d2b`, encre `#1f2a1c`, tomate `#ff5a36`, jaune `#ffd166`, sauge `#cfe3c1`.
- **Formes.** Des rayons généreux (28 à 32 px pour les cartes), des pastilles, et un disque — le
  soleil — qui déborde du coin de l'écran. Aucune bordure fine, aucun filet : les surfaces se
  distinguent par leur couleur.
- **Caractère.** Bricolage Grotesque, en trois graisses (400, 600, 800), par
  `@expo-google-fonts/bricolage-grotesque`. Une seule famille, comme aujourd'hui, par le même
  circuit : `tools/polices.ts`, sous-ensemble pour le site, `expo-font` en natif. Space Grotesk
  sort du dépôt.
- **Hiérarchie.** Par écran : un chiffre très grand (64 px et plus), une phrase, une action. Le
  texte courant ne descend pas sous 14 px.
- **L'objet signature** n'est plus le cadran. C'est le bloc vert forêt qui porte le grand chiffre,
  un par écran. Une part d'un tout se montre par une barre quand elle a quelque chose à dire ; le
  composant `Cadran` disparaît.
- **Le mouvement** garde ses règles : l'échelle `MOTION`, le compteur qui monte, rien quand le
  système demande moins de mouvement.

### Ce qui la contraint

- **Contraste AA mesuré**, comme aujourd'hui : 4,5:1 pour tout texte, 3:1 pour un chiffre de 24 px
  et plus. Le blanc sur tomate de la maquette ne passe pas en petit corps : la tomate porte de
  l'encre sombre, ou seulement de grands chiffres. Les valeurs ci-dessus s'ajustent pour tenir la
  barre ; les rapports mesurés s'écrivent dans `tokens.ts` et un test les vérifie.
- **Un thème sombre**, à dessiner : un « soir » de la même palette (fond vert-noir, texte crème,
  mêmes accents), pas un retour à l'ancien. `verifie:theme` continue de passer.
- **Les jetons restent la source.** Couleurs, tailles et rayons vivent dans `tokens.ts`, la feuille
  est engendrée. La palette est renommée par rôle ; les entrées mortes (`heroFrom`, `heroTo`, les
  couleurs du cadran) partent.
- **Les illustrations** (accueil, états vides, griffonnages) sont redessinées ou retirées : aucune
  ne reste en indigo.
- **Icône, écran de lancement, image de partage, couleur de thème du manifeste** suivent la
  nouvelle palette, par les scripts existants.

### Validation visuelle

Avant de dérouler tous les écrans, « Aujourd'hui » et « Manger » sont construits en vrai et montrés
à l'utilisateur, en clair et en sombre, à 360 px. Le reste suit une fois ces deux-là approuvés.

## Le ménage (deuxième chantier)

Une fois l'interface en place :

- supprimer les composants, jetons, icônes, illustrations, textes et fonctions que plus rien
  n'emploie ; la liste se constate à l'outil (exports inutilisés), pas à la mémoire ;
- supprimer les commentaires qui racontent l'ancienne interface ; garder ceux qui expliquent un
  piège encore vrai ;
- mettre `AGENTS.md` d'accord avec la nouvelle interface : les règles « un seul objet signature »,
  « quatre sections et deux niveaux » et le renvoi vers la section du README sont réécrits ;
- `ROADMAP.md` et `AUDIT.md` partent dans `docs/`, le second sous `docs/historique/`.

Rien n'est supprimé de ce que l'utilisateur n'a pas mentionné sans avoir été regardé d'abord ; en
cas de doute, la question est posée.

## La documentation (troisième chantier)

**Le README** tient en une page et parle de l'application : ce qu'elle fait et pour qui, ce qu'elle
calcule en quelques lignes, deux captures d'écran, comment la lancer, où lire la suite.

**`docs/`** reçoit le reste, déplacé et non réécrit — sauf ce que la refonte rend faux :

| Fichier | Contenu |
|---|---|
| `docs/calculs.md` | Les formules et leurs sources, les repères vérifiés par les tests. |
| `docs/architecture.md` | Les paquets, la base de code unique, le pré-rendu, le stockage, le hors-ligne. |
| `docs/design.md` | Le système visuel Solaire, le parcours, le mouvement. Écrit neuf. |
| `docs/pieges.md` | Les pièges rencontrés et les décisions qui en découlent. |
| `docs/exploitation.md` | Commandes, montée de versions, avis de sécurité, publication. |
| `docs/historique/` | `AUDIT.md`, les écarts avec l'ancienne maquette, ce document. |

## Contraintes de réalisation

- **La CI doit changer, et cela demande un accord explicite.** `.github/workflows/ci.yml` vérifie
  que `metabolisme.html` contient les liens des quatre onglets et certains libellés. Ces contrôles
  sont à réécrire pour le nouveau parcours — même exigence, nouvelles cibles. Le commit se fera
  avec `VITAE_CI=1`, en disant ce qui a changé.
- **Aucun nouveau module natif.** Une police et rien d'autre.
- **Les trois lots en attente** (fiabilité, dépendances, Tailwind 4) sont commités avant de
  commencer, pour que la refonte ait son propre historique.
- **Par étapes vérifiables** : fondations (jetons, police, composants de base), navigation et
  « Aujourd'hui », les quatre détails, les autres écrans, puis ménage, puis documentation. Après
  chaque étape : tests, types, règles, `verifie:*`, export web et Android.
- **Développement par les tests** pour tout ce qui entre dans `packages/core`.

## Tranché par l'auteur du document, à corriger si besoin

- Pas de « séance du jour » sur « Aujourd'hui » (voir plus haut).
- Titres et descriptions des pages indexées inchangés.
- L'encart d'« Aujourd'hui » reprend le drapeau le plus prioritaire des quatre détails.
- Le site installé s'ouvre sur `/aujourdhui` ; `/` propose « Reprendre ».
- `/aujourdhui` n'est pas indexée.
- `ROADMAP.md` et `AUDIT.md` sont déplacés, pas supprimés.

## Laissé à qui construit

Le découpage en composants, les noms, les valeurs exactes des couleurs dans les bornes de contraste,
le dessin du thème sombre et des illustrations, la mise en page sur grand écran, l'ordre fin des
sections quand ce document ne le fixe pas.

## Annexe : ce qui doit rester atteignable

- Dépense totale, facteur d'activité et son libellé ; décomposition repos / mouvement / digestion
  et la phrase sur la digestion ; IMC, sa catégorie, le poids santé, l'axe.
- Repère quotidien, note de l'objectif, fourchette min / max avec l'écart et le rythme
  hebdomadaire, repère de dépense, avertissement de fourchette relevée ; macronutriments en grammes
  et en kcal, leurs indications, la note sur la base des protéines ; recettes proposées ; choix de
  l'objectif.
- Dernière pesée et son ancienneté, chemin parcouru, saisie d'une pesée, courbe, tendance et
  comparaison au plan, historique ; trois cibles ; projection (écart, rythme, durée, échéance,
  courbe), note de projection, jugement sur le rythme.
- Mouvement total, partage quotidien / séances, répartition de l'écart mouvement / alimentation ;
  gestes du quotidien, lien vers les rappels ; programme de la semaine.
- Encart pédagogique et ses sept déclencheurs ; lien « la suite » ; les seize notions.
- Profil, réglages (rappels, apparence), données (sauvegarde, restauration, effacement),
  confidentialité.
