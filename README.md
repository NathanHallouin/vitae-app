# Métabolisme de base

Combien votre corps dépense, combien manger, combien bouger — calculé pour vous, expliqué
simplement, sans compte à créer.

<p>
  <img src="docs/captures/aujourdhui.png" alt="L'écran « Aujourd'hui » : le repère du jour et les cartes Manger, Bouger, Mon poids" width="260">
  <img src="docs/captures/manger.png" alt="La page « Manger » : le repère quotidien, l'objectif et la fourchette" width="260">
</p>

## Ce que fait l'application

Vous répondez à quatre questions — qui vous êtes, vos mesures, comment vous bougez, ce que vous
voulez. L'application calcule le reste et le range en un écran et quatre pages :

- **Aujourd'hui** — votre repère du jour, et l'essentiel en trois cartes.
- **Manger** — une fourchette de calories plutôt qu'un chiffre à tenir, la répartition en
  protéines, lipides et glucides, et des recettes choisies pour tomber près de vos repères.
- **Bouger** — ce que votre quotidien dépense déjà, les gestes qui comptent, et un programme de
  séances au poids du corps adapté à votre âge, votre poids et votre objectif.
- **Mon poids** — vos pesées, la tendance, un poids à viser et le temps qu'il demanderait.
- **D'où viennent mes chiffres** — la dépense poste par poste, et ce que l'IMC dit et ne dit pas.

À côté : soixante-deux **recettes** avec leurs calories et leurs protéines par portion, et un
**cours** de seize notions d'une minute chacune, qui se lit sans avoir rien rempli.

## Ce qu'elle ne fait pas

- **Elle ne collecte rien.** Aucun compte, aucun serveur, aucune base de données : votre profil et
  vos pesées restent sur votre appareil, et tous les calculs s'y font.
- **Elle ne compte pas vos calories.** Rien à saisir au quotidien. Elle donne des repères et leur
  marge, pas un total à ne pas dépasser.
- **Elle ne remplace pas un avis médical.** Les chiffres sont des estimations — la dépense réelle
  varie d'environ 10 % d'une personne à l'autre — et l'application le dit sur chaque page.

## Sur quoi reposent les chiffres

Le métabolisme de base vient de l'équation de Mifflin-St Jeor ; la dépense totale, d'un facteur
d'activité qui distingue le mouvement du quotidien des séances. La fourchette d'apport ne descend
jamais sous le métabolisme de base, et l'application le dit quand elle a dû la relever ou quand
l'objectif passe sous un plancher de sécurité. Au-delà d'un IMC de 30, les protéines sont calculées
sur un poids ajusté plutôt que sur le poids total. Tout est détaillé, formules et tables comprises, dans [docs/calculs.md](docs/calculs.md), et
chaque repère est tenu par un test.

## Une seule base de code

iOS, Android et le site sortent du même code Expo (React Native, expo-router, Tailwind par
Uniwind). Le site est pré-rendu page par page, lisible sans JavaScript, installable et utilisable
hors ligne. Les calculs vivent dans un paquet sans dépendance d'interface, testé seul.

```sh
bun install
bun run generate     # jetons, icônes, polices, recettes, sitemap — indispensable après un clone
bun run dev:web      # dans le navigateur
bun run dev          # Expo, choix de la plateforme au lancement
bun run test
```

## Pour aller plus loin

| | |
|---|---|
| [docs/calculs.md](docs/calculs.md) | Les formules et les repères vérifiés |
| [docs/design.md](docs/design.md) | Le parcours et l'identité visuelle |
| [docs/architecture.md](docs/architecture.md) | Comment le dépôt est construit |
| [docs/pieges.md](docs/pieges.md) | Ce qui a cassé une fois, et la parade |
| [docs/exploitation.md](docs/exploitation.md) | Commandes, publication, montées de version |
| [docs/ROADMAP.md](docs/ROADMAP.md) | La suite |
| [AGENTS.md](AGENTS.md) | Les règles pour travailler sur ce dépôt |
