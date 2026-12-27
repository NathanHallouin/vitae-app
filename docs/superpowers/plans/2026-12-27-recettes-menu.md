# Les recettes deviennent le menu de la journée — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Retirer les liens vers les sites de recettes, puis faire des soixante-deux recettes le menu de la journée : une fiche qui dit la part de son lecteur, un plat choisi par repas, des favoris, une liste de courses.

**Architecture:** Tout calcul et toute copie vivent dans `packages/core`, écrits par les tests : le moteur (`recipes.ts`) perd son catalogue extérieur et reçoit le catalogue en paramètre ; deux modules neufs, `menu.ts` et `courses.ts`, portent le reste. Trois clés locales (`vitae.v1.favoris`, `.menu`, `.courses`) suivent le modèle de `storage.ts` + `donnees.ts`, et `ProfileProvider` reste leur seul point de passage. Les écrans ne font qu'afficher.

**Tech Stack:** Expo 58, expo-router (export statique), Uniwind, Bun (`bun test`), Biome.

**Spec:** `docs/superpowers/specs/2026-12-27-recettes-menu-design.md` — à lire avant chaque tâche, avec `AGENTS.md`, `docs/architecture.md` et `docs/pieges.md`.

## Global Constraints

- `packages/core` n'importe ni React, ni React Native, ni `node:fs`, ni `packages/content`. Tout ajout y est écrit par le test d'abord.
- Textes d'interface en français, au vouvoiement, dans `packages/core` ; aucun libellé nouveau en dur dans un composant.
- Aucun test `Platform.OS` : une différence web / natif passe par une paire `.ts` / `.web.ts` exportant les mêmes noms (`bun run verifie:paires`).
- Le premier rendu du navigateur est celui du fichier livré : favoris, menu, liste et paramètre `repas` n'agissent qu'après l'hydratation, par le mécanisme du profil (`LECTURE_IMMEDIATE`, lecture dans un effet).
- Titres, descriptions, canoniques, JSON-LD et contenu pré-rendu des fiches et du catalogue inchangés. `/recettes/courses` en `noindex`, hors sitemap.
- Aucune jauge, aucun historique des jours passés : le total du menu est une phrase.
- Un favori ne franchit ni le plancher de densité, ni un filtre, ni la règle de variété.
- Liste de courses : dans le doute, deux lignes restent deux lignes.
- Un lien est un `<Link asChild>` ; un titre passe par `Titre` avec son rang ; pas de contrôle dans un lien ; pas de second `Bloc` ni de second encart sur une page.
- Couleurs : uniquement des couples déjà mesurés par `tokens.test.ts`.
- Fichiers `*.generated.*` jamais modifiés à la main (`bun run generate`).
- Un commentaire rendu faux par une tâche se corrige dans cette tâche.
- **Aucun commit sans demande de l'utilisateur.** S'il le demande : un commit par étape, jamais `--no-verify`.
- Après chaque tâche : `bun run check && bun run typecheck && bun run test`. Après chaque tâche qui touche `apps/app` : en plus `bun run build:web && bun run verifie:export && bun run verifie:paires`.

## Review Focus

- **Adresse ouverte à froid** — `/recettes/<slug>?repas=soir` rechargée avec un profil enregistré : aucune erreur d'hydratation, la carte « Votre part » passe de l'invitation à la part du dîner. (Vérifié à la main, tâche 12 ; `verifie:export` tient le fichier livré.)
- **Minuit, application restée ouverte** — les écrans de `(tabs)` restent montés : un plat choisi hier ne doit pas rester « au menu » aujourd'hui. (Test `menuDuJour` à date changée, tâche 5 ; relecture au retour sur l'écran, tâche 7.)
- **Stockage refusé** (navigation privée, quota) — choisir, garder, ajouter à la liste fonctionnent pour la session, sans plantage et sans annoncer un enregistrement. (Tests à support qui lève, tâches 5, 8, 11.)
- **Filtres qui vident un repas** — « sans laitages » + « sans œufs » au petit-déjeuner, ou « Changer » au-delà de ce qui reste : la phrase d'absence, jamais une carte vide ni une boucle ; le total du menu reste sensé. (Tests tâches 1 et 6.)
- **320 px de large, titre long** — « Pancakes à l'avoine et au fromage blanc » avec deux boutons, ou un article de courses avec trois recettes d'origine : rien ne déborde ni ne se coupe au milieu d'un mot. (Vérifié à la main, tâche 12.)

---

## Étape 1 — Le ménage

### Task 1 : Le moteur sans catalogue extérieur

**Files:** Modify `packages/core/src/recipes.ts`, `packages/core/src/plan.test.ts`, `packages/content/src/index.ts`, `packages/content/src/suggestions.test.ts`, `apps/app/src/components/screens/RecipesCard.tsx`, `apps/app/package.json`, `apps/app/app.config.js`, `packages/core/src/icons.ts`, `apps/app/src/components/ui/Icon.tsx`

**Produces** (dans `recipes.ts`) :

```ts
export type CleRepas = 'matin' | 'midi' | 'soir';
export const REPAS: readonly { cle: CleRepas; nom: string; part: number; slot: Slot }[];
// matin « Petit-déjeuner » 0.25 matin · midi « Déjeuner » 0.35 plat · soir « Dîner » 0.3 plat
export interface Recipe { slug: string; title: string; kcal: number; prot: number; slot: Slot; base: Base; contient: Ingredient[] }
export function platMaison(e: EntreeMaison): Recipe;            // inchangée, sans `source` ni `url`
export interface Suggestion extends Recipe { repas: CleRepas; slotKey: string; portions: number; totalKcal: number; totalProt: number; missingKcal: number }
export interface MealSuggestions { cle: CleRepas; name: string; budget: number; recipes: Suggestion[] }
export interface RecipeOptions { excluded?: Exclusion[]; offsets?: Record<string, number> }
export function buildRecipeSuggestions(m: Metrics, goal: GoalKey, plats: Recipe[], options?: RecipeOptions): MealSuggestions[];
export const REPAS_SANS_RECETTE = 'Aucune de nos recettes ne passe vos filtres pour ce repas.';
```

`slotKey` vaut `` `${cle}-${rang}` `` (`midi-0`). `RECIPES`, `Source`, `SourceExterne`, `url`, l'option `maison`, `maisonDAbord`, `maisonEnDernier` et la réserve « comptée » disparaissent.

- [ ] Réécrire le bloc « recettes proposées » de `plan.test.ts` sur un catalogue d'essai de douze plats écrit dans le test (4 du matin sur 2 bases, 8 plats sur 5 bases, dont deux sous 7 g / 100 kcal). Garder, réécrits : deux par repas sans répétition ; jamais deux fois la même base dans un repas ; quatre bases distinctes entre midi et soir ; plancher de densité en déficit ; filtres appliqués ; budgets à 90 % ; portions ; stabilité à profil égal ; « changer » (deux tests). Supprimer les quatre tests nommés par la spec, étape 1. Ajouter :

```ts
test('hors déficit, toute recette qui passe les filtres est proposable', () => {
  // en « masse » et « maintien », à force de « changer », chaque plat du catalogue d'essai sort
});
test('un repas sans candidat rend une liste vide, pas une exception', () => {
  const repas = buildRecipeSuggestions(m, 'maintien', SEULEMENT_DES_PLATS);
  expect(repas[0].recipes).toEqual([]);          // aucun plat du matin
  expect(repas[1].recipes.length).toBeGreaterThan(0);
});
test('« changer » au-delà de ce qui reste ne boucle pas et ne répète rien', () => {
  const repas = buildRecipeSuggestions(m, 'maintien', UN_SEUL_PLAT, { offsets: { 'midi-0': 50 } });
  expect(repas.flatMap((r) => r.recipes).length).toBeLessThanOrEqual(1);
});
test('chaque repas porte sa clé', () => {
  expect(buildRecipeSuggestions(m, 'maintien', ESSAI).map((r) => r.cle)).toEqual(['matin', 'midi', 'soir']);
});
```

- [ ] Les voir échouer, puis retirer le catalogue extérieur et simplifier `tirage` selon la spec (« Dans quoi l'on tire ») : en déficit, inchangé ; hors déficit, tous les candidats. Réécrire l'en-tête du module, qui justifie encore les liens de recherche.
- [ ] `suggestions.test.ts` : supprimer les deux tests sur l'extérieur ; « chaque filtre reste couvert » devient « sous chaque filtre seul, chaque repas a ses deux propositions, sur 36 profils ».
- [ ] `RecipesCard` : appel à trois arguments, clés `cle`, plus de branche extérieure ni d'`expo-web-browser`, `REPAS_SANS_RECETTE` quand `recipes` est vide, phrase d'introduction sans « recherche sur un site de cuisine ». Le lien vers la fiche est un `<Link asChild>`.
- [ ] Retirer `expo-web-browser` de `apps/app/package.json` et de `app.config.js`, puis `bun install`. Retirer l'icône `lienExterne` des deux fichiers si plus rien ne l'emploie.
- [ ] Vérification complète (voir Global Constraints).

### Task 2 : « Sans laitages », et des déclarations vérifiées

**Files:** Modify `packages/core/src/recipes.ts`, `packages/core/src/plan.test.ts`, `packages/content/recettes/steak-hache-et-puree-de-brocolis.md`, `packages/content/src/suggestions.test.ts`, `apps/app/src/components/screens/RecipesCard.tsx` (libellé d'accessibilité) · Create `packages/content/src/contient.test.ts`

**Produces:** `Exclusion` gagne `'laitier'` ; `EXCLUSIONS` gagne `{ key: 'laitier', label: 'Sans laitages' }` ; `ECARTE.laitier = ['laitier']`.

- [ ] Tests, puis code :

```ts
test('« sans laitages » écarte tout plat qui en contient', () => {
  expect(respecteExclusions(['laitier'], ['laitier'])).toBe(false);
  expect(respecteExclusions(['viande'], ['laitier'])).toBe(true);
});
test('un profil enregistré avant ce filtre se relit tel quel', () => {
  expect(parseProfile(JSON.stringify({ ...PROFIL_V3, excluded: ['porc', 'laitier', 'inconnu'] }))?.excluded)
    .toEqual(['porc', 'laitier']);
});
```

- [ ] `contient.test.ts` : pour chaque recette de `RECETTES`, tout ingrédient dont le texte mis à plat (`aplatir`) contient un mot d'une famille exige la déclaration correspondante dans `platsMaison()` — familles `laitier`, `oeufs`, `poisson`, `porc`, `viande`, mots repérés par mot entier, exceptions dans une liste nommée (« lait de coco », « beurre de cacahuète »…) dont chaque entrée doit encore porter, comme dans `descriptions.test.ts`. Le voir échouer sur le steak haché ; ajouter `laitier` à son `contient` ; `bun run content`.
- [ ] `suggestions.test.ts` : `laitier` rejoint les filtres testés seuls. Ajouter un test qui **nomme** le trou assumé : avec `['laitier', 'oeufs']`, le petit-déjeuner n'a aucune proposition ; le commentaire dit que ce test doit être retourné le jour où une recette le comble.
- [ ] `RecipesCard` : le libellé d'accessibilité des pastilles préfixe « Sans » à un libellé qui le dit déjà (« Sans sans poisson ») ; il devient le libellé seul.
- [ ] Vérification complète.

---

## Étape 2 — La fiche dit la part de son lecteur

### Task 3 : La part d'un repas, dans le métier

**Files:** Create `packages/core/src/menu.ts`, `packages/core/src/menu.test.ts` · Modify `packages/core/src/recipes.ts` (exporter le calcul de portions), `packages/core/package.json` si les exports y sont listés

**Produces** (dans `menu.ts`) :

```ts
export interface Part { repas: CleRepas; budget: number; portions: number; totalKcal: number; totalProt: number; missingKcal: number }
export function partDuRepas(plat: { kcal: number; prot: number }, m: Metrics, repas: CleRepas): Part;
export function repasPossibles(slot: Slot): CleRepas[];              // matin → ['matin'] ; plat → ['midi', 'soir']
export function lireRepas(valeur: unknown, slot: Slot): CleRepas;    // valeur inconnue ou hors du moment → le premier possible
export function portionsDeDepart(portionsRecette: number, part: Part | null): number; // max des deux ; sans part, la recette
export const TEXTES_PART: { titre: 'Votre part'; portions: 'Combien de portions ?'; invitation: string; action: string };
export function phrasesPart(part: Part): { repas: string; apport: string; manque: string | null };
```

`partDuRepas` appelle le calcul que `toSuggestion` emploie déjà (même arrondi au demi, plafond `MAX_PORTIONS`, seuil de 80 kcal) — une seule fonction, exportée de `recipes.ts`, pas une copie.

- [ ] Tests, puis code :

```ts
test('la part de la fiche est celle de « Manger », au chiffre près', () => {
  const s = buildRecipeSuggestions(m, 'maintien', ESSAI)[1].recipes[0];
  expect(partDuRepas(s, m, 'midi')).toMatchObject({ portions: s.portions, totalKcal: s.totalKcal, totalProt: s.totalProt, missingKcal: s.missingKcal });
});
test('déjeuner et dîner n’ont pas le même budget', () => {
  expect(partDuRepas(PLAT, m, 'midi').budget).toBe(Math.round(m.target * 0.35));
  expect(partDuRepas(PLAT, m, 'soir').budget).toBe(Math.round(m.target * 0.3));
});
test('un repas illisible ou hors du moment retombe sur le premier possible', () => {
  expect(lireRepas('soir', 'plat')).toBe('soir');
  expect(lireRepas('soir', 'matin')).toBe('matin');
  expect(lireRepas(undefined, 'plat')).toBe('midi');
  expect(lireRepas(['midi', 'soir'], 'plat')).toBe('midi');
});
test('le sélecteur ne démarre jamais sous la part', () => {
  expect(portionsDeDepart(4, { ...PART, portions: 1.5 })).toBe(4);
  expect(portionsDeDepart(1, { ...PART, portions: 1.5 })).toBe(1.5);
  expect(portionsDeDepart(2, null)).toBe(2);
});
test('les phrases de la part', () => {
  const p = phrasesPart({ repas: 'midi', budget: 735, portions: 1.5, totalKcal: 690, totalProt: 52, missingKcal: 0 });
  expect(p.repas).toBe('Pour votre déjeuner : 1,5 portion');
  expect(p.apport).toBe(`690 kcal sur environ 735 · 52 g de protéines`);
  expect(p.manque).toBeNull();
  expect(phrasesPart({ ...PART, repas: 'matin', portions: 2 }).repas).toBe('Pour votre petit-déjeuner : 2 portions');
});
```

`manque`, quand `missingKcal > 0`, reprend mot pour mot la phrase de `RecipesCard` (« Il manquera … kcal pour le repère de ce repas : ajoutez du pain, du riz ou un laitage plutôt qu'une portion de plus. »), qui déménage ici ; `RecipesCard` l'appelle.

### Task 4 : La carte « Votre part » sur la fiche

**Files:** Create `apps/app/src/components/recette/VotrePart.tsx` · Modify `apps/app/app/recettes/[slug].tsx`, `apps/app/src/components/recette/RecetteAtelier.tsx`, `apps/app/src/components/screens/RecipesCard.tsx`

**Consumes:** tout `menu.ts` (tâche 3) ; `useProfile().metrics`.

- [ ] `VotrePart` : une `Card` entre les repères et l'atelier. Avec profil : les trois phrases, et deux pastilles « Déjeuner » / « Dîner » (`useGroupeRadio`) quand `repasPossibles` en rend deux. Sans profil : `TEXTES_PART.invitation` et un bouton-lien vers `/profil`. Pas de `Bloc`.
- [ ] `[slug].tsx` : le repas est un état initialisé à `repasPossibles(moment)[0]`, puis réglé sur `lireRepas(params.repas, moment)` dans un effet — jamais lu au premier rendu. `seoDe` ne bouge pas.
- [ ] `RecetteAtelier` : reçoit `part: Part | null` ; libellé `TEXTES_PART.portions` ; valeur de départ `portionsDeDepart(...)`, réappliquée quand la part arrive ou change **tant que l'utilisateur n'a pas touché au sélecteur**. « − » depuis 1,5 mène à 1, « + » à 2.
- [ ] `RecipesCard` : le lien d'une proposition devient `/recettes/<slug>?repas=<cle>`.
- [ ] Vérification complète, avec `build:web`. Contrôle : `grep -c 'Votre part' apps/app/dist/recettes/chili-con-carne.html` ≥ 1 et le fichier contient l'invitation, pas un nombre de kcal personnel.

---

## Étape 3 — Le menu du jour

### Task 5 : Le menu enregistré

**Files:** Modify `packages/core/src/storage.ts`, `packages/core/src/donnees.ts`, `packages/core/src/menu.ts` et leurs tests (`storage.test.ts`, `donnees.test.ts`, `menu.test.ts`)

**Produces:**

```ts
// storage.ts
export const MENU_KEY = 'vitae.v1.menu';
export type ChoixDuJour = Partial<Record<CleRepas, string>>;         // repas → slug
export function parseMenu(raw: string | null, aujourdhui: string): ChoixDuJour;  // {} si autre jour, autre version, illisible
export function loadMenu(aujourdhui?: string): ChoixDuJour;
export function saveMenu(choix: ChoixDuJour, aujourdhui?: string): boolean;      // écrit { v: 1, jour, repas }
// donnees.ts
export interface EcritureMenu { ecrit: boolean; choix: ChoixDuJour }
export function choisirPlat(repas: CleRepas, slug: string, aujourdhui?: string): EcritureMenu;
export function libererPlat(repas: CleRepas, aujourdhui?: string): EcritureMenu;
// menu.ts
export function choixValides(choix: ChoixDuJour, plats: Recipe[], excluded: Exclusion[]): ChoixDuJour;
```

`concerneLesDonnees` reconnaît `MENU_KEY` ; `effacerDonnees` l'efface.

- [ ] Tests, puis code :

```ts
test('un menu d’hier ne compte plus', () => {
  saveMenu({ midi: 'chili-con-carne' }, '2026-12-26');
  expect(loadMenu('2026-12-27')).toEqual({});
  expect(loadMenu('2026-12-26')).toEqual({ midi: 'chili-con-carne' });
});
test('choisir aujourd’hui n’hérite pas des repas d’hier', () => {
  saveMenu({ soir: 'dahl' }, '2026-12-26');
  expect(choisirPlat('midi', 'chili', '2026-12-27').choix).toEqual({ midi: 'chili' });
});
test('une clé de repas inconnue ou un slug qui n’est pas une chaîne tombent seuls', () => {
  expect(parseMenu(JSON.stringify({ v: 1, jour: J, repas: { midi: 'a', gouter: 'b', soir: 3 } }), J)).toEqual({ midi: 'a' });
});
test('choisir relit avant d’écrire : un autre onglet a pu choisir le dîner', () => { /* saveMenu({soir}) puis choisirPlat('midi') → les deux */ });
test('stockage refusé : le choix vaut pour la session', () => {
  setProfileStore(SUPPORT_QUI_LEVE);
  expect(choisirPlat('midi', 'chili', J)).toEqual({ ecrit: false, choix: { midi: 'chili' } });
});
test('un filtre, une recette disparue ou un mauvais moment libèrent le plat', () => {
  expect(choixValides({ matin: 'porridge', midi: 'saumon', soir: 'disparue' }, ESSAI, ['poisson'])).toEqual({ matin: 'porridge' });
  expect(choixValides({ soir: 'porridge' }, ESSAI, [])).toEqual({});
});
test('« tout effacer » efface le menu', () => { /* effacerDonnees() puis loadMenu(J) → {} */ });
```

### Task 6 : Le moteur connaît le jour et les choix

**Files:** Modify `packages/core/src/recipes.ts`, `packages/core/src/menu.ts`, `packages/core/src/plan.test.ts`, `packages/core/src/menu.test.ts`

**Produces:**

```ts
// recipes.ts
export interface RecipeOptions { excluded?; offsets?; jour?: string; retenus?: ChoixDuJour }
export interface MealSuggestions { cle; name; budget; retenu: Suggestion | null; recipes: Suggestion[] }
// menu.ts
export interface TotalMenu { kcal: number; prot: number; cibleKcal: number; cibleProt: number; restants: CleRepas[] }
export function totalDuMenu(repas: MealSuggestions[], m: Metrics): TotalMenu | null;   // null si rien n'est retenu
export function phrasesMenu(total: TotalMenu): { total: string; suite: string | null };
export const TEXTES_MENU: { choisir: 'Choisir'; changer: 'Changer'; changerDAvis: 'Changer d’avis'; auMenu: 'Au menu'; … };
export function libelleMettreAuMenu(repas: CleRepas, auMenu: boolean): string;
// « Mettre au menu de ce déjeuner » / « Au menu de ce déjeuner · retirer » (ce petit-déjeuner, ce dîner)
```

`ChoixDuJour` est défini dans `storage.ts`, qui importe déjà `recipes.ts` : pour ne pas fermer un cycle, `recipes.ts` déclare l'option avec le type structurel `Partial<Record<CleRepas, string>>`. `cibleProt` vient de `buildMacros(m, { prot: '', fat: '', carb: '' })[0].grams`, comme `jour.ts`.

- [ ] Tests, puis code :

```ts
test('mêmes propositions tout au long d’un jour, d’autres le lendemain', () => {
  const a = slugs(buildRecipeSuggestions(m, 'maintien', ESSAI, { jour: '2026-12-27' }));
  expect(slugs(buildRecipeSuggestions(m, 'maintien', ESSAI, { jour: '2026-12-27' }))).toEqual(a);
  const jours = ['2026-12-28', '2026-12-29', '2026-12-30'].map((jour) => slugs(buildRecipeSuggestions(m, 'maintien', ESSAI, { jour })).join());
  expect(new Set([a.join(), ...jours]).size).toBeGreaterThan(1);
});
test('un plat retenu occupe son repas, et n’est proposé nulle part ailleurs', () => {
  const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, { retenus: { midi: 'chili' } });
  expect(repas[1].retenu?.slug).toBe('chili');
  expect(repas[1].retenu?.repas).toBe('midi');
  expect(repas.flatMap((r) => r.recipes).map((r) => r.slug)).not.toContain('chili');
});
test('la base d’un plat retenu est tenue pour servie', () => { /* chili (bœuf) retenu à midi → aucun bœuf proposé le soir tant que d’autres bases restent */ });
test('un plat retenu reste au menu même sous le plancher de densité', () => { /* 'seche', retenus: { soir: 'dahl' } → retenu.slug === 'dahl' */ });
test('un slug retenu inconnu est ignoré', () => { /* retenu === null, deux propositions */ });
test('le total du menu', () => {
  const t = totalDuMenu(repasAvec({ midi: 'chili' }), m);
  expect(t?.restants).toEqual(['matin', 'soir']);
  expect(t?.cibleKcal).toBe(m.target);
  expect(totalDuMenu(repasAvec({}), m)).toBeNull();
});
test('les phrases du menu', () => {
  expect(phrasesMenu({ kcal: 1420, prot: 96, cibleKcal: 2100, cibleProt: 140, restants: ['soir'] }))
    .toEqual({ total: `Votre menu : ${kcal(1420)} kcal sur ${kcal(2100)}, 96 g de protéines sur 140.`, suite: 'Il reste le dîner à choisir.' });
  expect(phrasesMenu({ ...T, restants: ['matin', 'soir'] }).suite).toBe('Il reste le petit-déjeuner et le dîner à choisir.');
  expect(phrasesMenu({ ...T, restants: [] }).suite).toBeNull();
});
```

Le test de stabilité de la tâche 1 (« à profil égal ») devient « à profil et jour égaux ».

### Task 7 : « Manger » devient le menu

**Files:** Modify `apps/app/src/state/ProfileProvider.tsx`, `apps/app/src/components/screens/RecipesCard.tsx`, `apps/app/src/components/recette/VotrePart.tsx`, `docs/design.md`

**Produces** (dans `useProfile()`) : `menu: ChoixDuJour`, `choisirPlat(repas: CleRepas, slug: string): void`, `libererPlat(repas: CleRepas): void`.

- [ ] `ProfileProvider` : `menu` rejoint `Donnees`, lu par `lire()` ; les deux gestes affichent `EcritureMenu.choix`. Le menu est relu quand un écran qui l'affiche reprend le focus (`useFocusEffect`) — les écrans de `(tabs)` restent montés, et minuit peut passer entre deux visites.
- [ ] `RecipesCard` : `buildRecipeSuggestions(metrics, goal, platsMaison(), { excluded, offsets, jour: todayISO(), retenus: choixValides(menu, plats, excluded) })`. Par repas : si `retenu`, lui seul avec « ✓ Au menu » et « Changer d'avis » ; sinon les propositions avec « Choisir » et « Changer » — deux boutons **à côté** du lien du titre, pas dedans. Sous les repas : `phrasesMenu` si `totalDuMenu` n'est pas nul ; la phrase sur la collation reste, et devient la suite quand le menu est complet. Introduction de la carte réécrite (copie dans `TEXTES_MENU`).
- [ ] `VotrePart` : le bouton `libelleMettreAuMenu(repas, auMenu)`, visible avec un profil seulement.
- [ ] `docs/design.md` : la ligne « Manger » du tableau des pages dit le menu.
- [ ] Vérification complète, avec `build:web`.

---

## Étape 4 — Les favoris

### Task 8 : Les favoris dans le métier

**Files:** Modify `packages/core/src/storage.ts`, `donnees.ts`, `sauvegarde.ts`, `recipes.ts`, `packages/content/src/recherche.ts`, et leurs tests

**Produces:**

```ts
// storage.ts
export const FAVORIS_KEY = 'vitae.v1.favoris';
export function loadFavoris(): string[];             // même forme et même tolérance que `loadLu`
export function saveFavoris(slugs: string[]): boolean;
// donnees.ts
export function basculerFavori(slug: string): { ecrit: boolean; favoris: string[] };
// sauvegarde.ts
export interface Sauvegarde { profil; pesees; lu; favoris: string[] }
// recipes.ts
export interface RecipeOptions { …; favoris?: string[] }
// recherche.ts
export interface Criteres { …; favoris?: string[]; seulementFavoris?: boolean }
```

- [ ] Tests, puis code :

```ts
test('garder puis oublier, du même geste', () => {
  expect(basculerFavori('chili').favoris).toEqual(['chili']);
  expect(basculerFavori('chili').favoris).toEqual([]);
});
test('stockage refusé : le favori vaut pour la session', () => { /* { ecrit: false, favoris: ['chili'] } */ });
test('une sauvegarde d’avant les favoris se relit, et une récente les rend', () => {
  expect(lireOk(SAUVEGARDE_SANS_FAVORIS).favoris).toEqual([]);
  expect(lireOk(construireSauvegarde(PROFIL, [], J, [], [], ['chili'])).favoris).toEqual(['chili']);
});
test('restaurer remplace les favoris ; échouer les remet', () => { /* sur le modèle des tests de `restaurerDonnees` */ });
test('« tout effacer » efface les favoris', () => {});
test('à garde-fous égaux, un favori est proposé avant les autres', () => {
  const repas = buildRecipeSuggestions(m, 'maintien', ESSAI, { favoris: ['dahl'] });
  expect(repas[1].recipes[0].slug).toBe('dahl');
});
test('en déficit, un favori sous le plancher de densité n’est pas proposé', () => { /* 'seche', favoris: ['dahl'] → absent */ });
test('un favori écarté par un filtre n’est pas proposé', () => {});
test('deux favoris de même base ne sortent pas dans le même repas', () => {});
test('les favoris passent en tête du catalogue, quel que soit le classement', () => {
  const r = chercherRecettes(RECETTES, { tri: 'rapide', favoris: [LENT.slug] });
  expect(r[0].slug).toBe(LENT.slug);
  expect(r).toHaveLength(RECETTES.length);
});
test('« Mes recettes » ne montre qu’elles, et compte comme un critère', () => {
  expect(chercherRecettes(RECETTES, { favoris: ['chili-con-carne'], seulementFavoris: true })).toHaveLength(1);
  expect(aDesCriteres({ seulementFavoris: true })).toBe(true);
  expect(aDesCriteres({ favoris: ['x'] })).toBe(false);
});
```

`construireSauvegarde` reçoit les favoris en dernier paramètre facultatif ; `SAUVEGARDE_VERSION` ne monte pas. `concerneLesDonnees` reconnaît `FAVORIS_KEY`.

### Task 9 : Garder une recette, à l'écran

**Files:** Create `apps/app/src/components/recette/BoutonGarder.tsx` · Modify `ProfileProvider.tsx`, `apps/app/app/recettes/[slug].tsx`, `apps/app/app/recettes/index.tsx`, `apps/app/src/components/recette/FiltresRecettes.tsx`, `RecipesCard.tsx`, `packages/core/src/icons.ts`, `apps/app/src/components/ui/Icon.tsx`, `packages/core/src/menu.ts` (copie), les écrans de données qui appellent `construireSauvegarde`

**Produces** (dans `useProfile()`) : `favoris: string[]`, `basculerFavori(slug: string): void`. Icône `coeur`. `TEXTES_FAVORIS: { garder: 'Garder cette recette'; gardee: 'Gardée'; filtre: 'Mes recettes' }`.

- [ ] Fiche : `BoutonGarder` près du titre, `accessibilityRole="switch"`, état annoncé.
- [ ] Catalogue : `criteres.favoris` vient du fournisseur ; marque `coeur` non interactive sur les cartes gardées ; pastille `TEXTES_FAVORIS.filtre` dans `FiltresRecettes`, rendue seulement s'il y a des favoris, comptée dans les filtres actifs. Vider les favoris pendant que la pastille est active la désactive.
- [ ] `RecipesCard` passe `favoris` au moteur.
- [ ] La sauvegarde exportée et l'écran d'erreur (`sauvegarderLeStockage`) emportent les favoris.
- [ ] Vérification complète, avec `build:web`. Contrôle : `apps/app/dist/recettes.html` liste les recettes dans le même ordre qu'avant la tâche (comparer les `href` avec `git stash` ou une copie de `dist`).

---

## Étape 5 — La liste de courses

### Task 10 : Lire et additionner les ingrédients

**Files:** Create `packages/core/src/courses.ts`, `packages/core/src/courses.test.ts`, `packages/content/src/courses.test.ts` · Modify `packages/core/src/quantites.ts` (exporter ce qui est réemployé)

**Produces:**

```ts
export type Famille = 'masse' | 'volume' | 'cs' | 'cc' | 'piece' | `unite:${string}`;
export interface LigneLue { quantite: number; famille: Famille; nom: string; precision: string }
export function lireLigne(ligne: string): LigneLue | null;           // null : pas de nombre en tête
export interface PlatACuisiner { slug: string; titre: string; portions: number; portionsRecette: number; ingredients: string[] }
export interface Article { cle: string; texte: string; recettes: string[] }   // `texte` est aussi la signature d'une coche
export interface Liste { comptes: Article[]; divers: Article[] }
export function listeDeCourses(plats: PlatACuisiner[]): Liste;
export function texteAPartager(liste: Liste, faits: Coche[]): string;
export interface Coche { cle: string; texte: string }
export function estCoche(article: Article, faits: Coche[]): boolean;  // même clé ET même texte
```

Règles que le code ne peut pas deviner : masses ramenées au gramme, volumes au millilitre, réaffichés en kg ou l à partir de 1000 ; « cuillère(s) à soupe » → `cs`, « à café » → `cc` ; une unité de contenant (« boîte », « tranche », « gousse », « pincée », « sachet », « brin »…) fait une famille `unite:<mot au singulier>` ; sans unité reconnue, `piece` et le nom commence au premier mot (« 2 oignons » → nom `oignon`). Le nom : texte après « de / d' », sans parenthèses ni ce qui suit la première virgule, mis à plat (minuscules, sans accents, singulier simple). `precision` garde ce qui a été retiré, réaffiché seulement si l'article ne vient que d'une ligne. Quantités mises à l'échelle par `portions / portionsRecette` avant addition, écrites par `formatQuantite` et accordées comme `scaleIngredient`.

- [ ] Tests, puis code :

```ts
test('lit quantité, famille et nom', () => {
  expect(lireLigne('600 g de bœuf haché à 5 %')).toMatchObject({ quantite: 600, famille: 'masse', nom: 'boeuf hache a 5 %' });
  expect(lireLigne('1,2 kg de paleron de bœuf')).toMatchObject({ quantite: 1200, famille: 'masse' });
  expect(lireLigne('2 cuillères à soupe d’huile d’olive')).toMatchObject({ quantite: 2, famille: 'cs', nom: 'huile d olive' });
  expect(lireLigne('3 gousses d’ail')).toMatchObject({ famille: 'unite:gousse', nom: 'ail' });
  expect(lireLigne('2 oignons')).toMatchObject({ quantite: 2, famille: 'piece', nom: 'oignon' });
  expect(lireLigne('120 g de quinoa (poids cru)')).toMatchObject({ nom: 'quinoa', precision: '(poids cru)' });
  expect(lireLigne('Sel, poivre')).toBeNull();
});
test('additionne ce qui est sûr', () => {
  const l = listeDeCourses([plat('a', ['2 oignons', '3 gousses d’ail', '500 g de tomates concassées']), plat('b', ['1 oignon', '2 gousses d’ail', '0,3 kg de tomates concassées'])]);
  expect(l.comptes.map((a) => a.texte)).toEqual(['5 gousses d’ail', '3 oignons', '800 g de tomates concassées']);
  expect(l.comptes[1].recettes).toEqual(['A', 'B']);
});
test('ne fusionne pas deux unités étrangères, ni deux noms voisins', () => {
  // « 1 citron » et « 2 cuillères à soupe de jus de citron » ; « 1 oignon » et « 1 oignon rouge » ; « 200 g de riz » et « 1 sachet de riz »
  expect(listeDeCourses([plat('a', LIGNES)]).comptes).toHaveLength(LIGNES.length);
});
test('met les portions à l’échelle avant d’additionner', () => {
  expect(listeDeCourses([{ ...plat('a', ['400 g de haricots rouges cuits']), portions: 2, portionsRecette: 4 }]).comptes[0].texte).toBe('200 g de haricots rouges cuits');
});
test('ce qui ne se compte pas se découpe et ne se répète pas', () => {
  const l = listeDeCourses([plat('a', ['Sel, poivre', 'Le jus d’un citron']), plat('b', ['Sel, poivre, thym'])]);
  expect(l.divers.map((a) => a.texte)).toEqual(['Le jus d’un citron', 'Poivre', 'Sel', 'Thym']);
});
test('une seule ligne garde sa précision ; une addition la perd', () => {});
test('une coche tombe quand la quantité change', () => {
  expect(estCoche({ cle: 'k', texte: '3 oignons', recettes: [] }, [{ cle: 'k', texte: '2 oignons' }])).toBe(false);
});
test('le texte partagé omet les articles cochés et tient en une ligne par article', () => {});
test('aucun plat : une liste vide, pas une exception', () => {
  expect(listeDeCourses([])).toEqual({ comptes: [], divers: [] });
});
```

- [ ] `packages/content/src/courses.test.ts` : sur les lignes de `RECETTES`, toute ligne commençant par un chiffre est lue (`lireLigne` non nul, `nom` non vide, `quantite > 0`) ; toute autre est dans la famille « sans quantité ». Et : `listeDeCourses` sur le catalogue entier ne lève pas et ne rend aucun article au texte vide. Ajuster l'analyseur jusqu'au vert — jamais les recettes, sauf faute réelle.

### Task 11 : La liste enregistrée

**Files:** Modify `packages/core/src/storage.ts`, `donnees.ts`, `courses.ts`, `packages/content/src/build.ts`, et leurs tests

**Produces:**

```ts
// storage.ts
export const COURSES_KEY = 'vitae.v1.courses';
export interface Courses { plats: { slug: string; portions: number }[]; faits: Coche[] }
export function loadCourses(): Courses;                // entrée par entrée ; portions hors de ]0, 24] écartée
export function saveCourses(courses: Courses): boolean;
// donnees.ts
export interface EcritureCourses { ecrit: boolean; courses: Courses }
export function ajouterAuxCourses(plats: { slug: string; portions: number }[]): EcritureCourses;  // remplace les portions d'un slug déjà présent
export function retirerDesCourses(slug: string): EcritureCourses;
export function cocherArticle(coche: Coche, fait: boolean): EcritureCourses;
export function viderCourses(): EcritureCourses;
// courses.ts
export function portionsACuisiner(portionsRecette: number, part: number): number;  // max des deux, arrondi au demi supérieur
export const TEXTES_COURSES: { titre: 'Liste de courses'; ajouter: 'Ajouter à la liste de courses'; ajouterMenu: 'Mettre ces plats sur la liste de courses'; partager: 'Partager la liste'; vider: 'Vider la liste'; divers: 'Assaisonnements, et ce qui ne se compte pas'; vide: string; copie: string; … };
export function compteurCourses(plats: number, articles: number): string;          // « 3 plats · 14 articles », accordé ; « 1 plat · 1 article »
```

- [ ] Tests, puis code : ajouter deux fois le même slug remplace ; retirer un plat laisse les coches (elles tomberont seules si le texte change) ; `viderCourses` rend `{ plats: [], faits: [] }` ; lecture tolérante entrée par entrée ; stockage refusé → `ecrit: false` et la liste demandée ; `effacerDonnees` efface `COURSES_KEY` ; `concerneLesDonnees(COURSES_KEY)` ; `portionsACuisiner(4, 1.5) === 4`, `(1, 1.5) === 1.5` ; `compteurCourses(0, 0)`, `(1, 1)`, `(3, 14)`.
- [ ] `build.ts` : une recette dont le slug vaut `courses` casse la compilation avec un message qui dit pourquoi.

### Task 12 : La page, le partage, et les trois entrées

**Files:** Create `apps/app/app/recettes/courses.tsx`, `apps/app/src/components/recette/ListeDeCourses.tsx`, `apps/app/src/lib/partage.ts`, `apps/app/src/lib/partage.web.ts` · Modify `ProfileProvider.tsx`, `apps/app/app/recettes/index.tsx`, `apps/app/src/components/recette/RecetteAtelier.tsx`, `RecipesCard.tsx`, `tools/verifie-export.ts` si la page y est attendue, `docs/architecture.md`, `docs/design.md`, `docs/ROADMAP.md`

**Produces:** `useProfile()` gagne `courses: Courses`, `ajouterAuxCourses`, `retirerDesCourses`, `cocherArticle`, `viderCourses`. `partage.*` : `export async function partagerTexte(texte: string, titre: string): Promise<'partage' | 'copie' | 'annule'>`.

- [ ] `partage.ts` : `Share.share`. `partage.web.ts` : `navigator.share` s'il existe, sinon `navigator.clipboard.writeText` et `'copie'` ; l'écran affiche alors `TEXTES_COURSES.copie`.
- [ ] `courses.tsx` : `SeoProps` avec `noindex: true`, déclaré par `generateMetadata` **et** `<Seo>` ; `Page`, un `h1`. La liste se construit de `courses.plats` croisés avec `getRecipe` (un slug disparu est ignoré). Plats avec « retirer », articles en `Cochable` (le composant sort de `RecetteAtelier` pour être partagé), section `divers`, « Partager », « Vider » avec la confirmation qu'emploie `DonneesCard`. Vide : `TEXTES_COURSES.vide` et un lien vers `/recettes`.
- [ ] Entrées : lien en tête du catalogue avec `compteurCourses` quand la liste n'est pas vide ; bouton `ajouter` dans l'atelier (portions du sélecteur) ; bouton `ajouterMenu` sous le total du menu (`portionsACuisiner` par plat retenu). Chaque ajout confirme et mène ou lie à la liste.
- [ ] Docs : `architecture.md` (tableau des modules : `recipes.ts` réécrit, `menu.ts`, `courses.ts`, clés de `storage.ts` ; « 62 recettes… et leur recherche »), `design.md` (fiche, catalogue, liste), `ROADMAP.md` (catalogue extérieur retiré, photos faites sur le site, « sans laitages » et son trou, liste de courses).
- [ ] Vérification complète, avec `build:web`. Contrôles : `grep -c noindex apps/app/dist/recettes/courses.html` ≥ 1 ; `grep -c courses apps/app/public/sitemap.xml` = 0.
- [ ] À la main, `bun run dev:web`, fenêtre de 320 px puis large, thème clair puis sombre : les cinq lignes de Review Focus, une par une. Noter ce qui a été vu.
