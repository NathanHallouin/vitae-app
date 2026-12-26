# Refonte « Solaire » — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remplacer la navigation à trois étages par un écran « Aujourd'hui » et quatre pages de détail, dans la direction artistique Solaire, puis nettoyer le dépôt et sortir la documentation du README.

**Architecture:** Les jetons (`packages/core/src/tokens.ts`) portent la nouvelle palette et engendrent la feuille ; les règles de parcours (`nav.ts`, `cours.ts`, un nouveau `jour.ts`) restent dans le métier, testées ; les écrans sont réécrits sur un petit jeu de composants neufs (`Bloc`, `Carte`, `EnTeteDetail`).

**Tech Stack:** Expo 58, expo-router, Uniwind + Tailwind 4, Bun, Biome.

**Spec:** `docs/superpowers/specs/2026-12-26-refonte-solaire-design.md`

## Global Constraints

- Calculs, formats enregistrés et contenu inchangés ; tout ajout au métier est écrit par les tests.
- Textes d'interface en français dans `packages/core`.
- Aucun test `Platform.OS` web / natif ; contenu replié par `display: 'none'`.
- Contraste mesuré : 4,5:1 pour tout texte, 3:1 à partir de 24 px. Vérifié par un test.
- Corps de texte courant jamais sous 14 px ; `input` reste à 16.
- Titres et descriptions des pages indexées inchangés ; `/aujourdhui` en `noindex`, hors sitemap.
- Pas de « séance du jour », pas de barre qui se remplit au fil de la journée.
- Aucun commit sans demande de l'utilisateur. Après chaque tâche : `bun run check`, `typecheck`, `test`, `verifie:theme`, `verifie:paires`.

## Review Focus

- Profil absent ou illisible sur `/aujourdhui` et les détails : l'invitation, jamais un écran vide ni un `NaN`.
- Écran de 320 px, libellés longs (« Prise de masse », grands nombres) : rien ne déborde, rien n'est coupé.
- Objectif « maintien », où la fourchette n'a pas d'écart et la projection n'est pas cohérente : « Aujourd'hui » et « Mon poids » restent sensés.
- Aucune pesée, ou pesée ancienne : la carte Poids invite, sans afficher « il y a NaN jours ».
- Thème sombre et retour à « système » : aucune surface restée claire, aucun texte sous le seuil.

---

### Task 1 : Les jetons Solaire

**Files:** Modify `packages/core/src/tokens.ts`, `tools/build-tokens.ts`, `apps/app/global.css` · Create `packages/core/src/tokens.test.ts`

**Produces:** `Palette` à rôles : `bg, surface, surface2, text, muted, faint, divider, fort, surFort, surFortDoux, accent, surAccent, soleil, surSoleil, sauge, surSauge, lien, errorBg, errorInk, warnBg, warnInk, macroProt, macroFat, macroCarb`. `FONT_SIZES` : `micro 12, small 13, base 15, body 16, input 16, titre3 19, titre2 24, titre1 32, chiffre3 22, chiffre2 34, chiffre1 68`. `RADII { carte: 28, bloc: 32, controle: 16 }`. `contraste(a: string, b: string): number`.

- [ ] Test : pour `LIGHT` et `DARK`, chaque paire texte / fond employée (`text/bg`, `muted/bg`, `muted/surface`, `faint/surface`, `surFort/fort`, `surFortDoux/fort`, `surAccent/accent`, `surSoleil/soleil`, `surSauge/sauge`, `lien/bg`, `warnInk/warnBg`, `errorInk/errorBg`, macros sur `surface`) a `contraste ≥ 4.5`. Le voir échouer.
- [ ] Écrire les deux palettes à partir des valeurs de la spec, ajustées jusqu'au vert ; engendrer la feuille ; adapter `@theme` de `global.css`.
- [ ] `bun run tokens && bun test packages/core/src/tokens.test.ts && bun run verifie:theme`.

### Task 2 : La police

**Files:** Modify `tools/polices.ts`, `apps/app/src/lib/polices.ts`, `apps/app/app/+html.tsx`, `apps/app/global.css`, `package.json`, `apps/app/app/(tabs)/_layout.tsx`

- [ ] `@expo-google-fonts/bricolage-grotesque` remplace `space-grotesk` ; coupes `BricolageGrotesque_400Regular`, `_600SemiBold`, `_800ExtraBold` ; classes `font-sans`, `font-sans-medium`, `font-display` conservées.
- [ ] `bun run fonts` ; l'export web ne livre que ces trois coupes (contrôle CI rejoué).

### Task 3 : Le parcours, dans le métier

**Files:** Modify `packages/core/src/nav.ts`, `nav.test.ts`, `cours.ts`, `cours.test.ts`, `constants.ts` · Create `packages/core/src/jour.ts`, `jour.test.ts`

**Produces:**
- `ROUTE_JOUR = '/aujourdhui'` ; `PAGES_DETAIL: NavPage[]` (alimentation « Manger », bouger « Bouger », poids « Mon poids », metabolisme « D'où viennent mes chiffres ») ; `SECTIONS` dont la première est `{ cle: 'jour', label: 'Aujourd’hui', racine: ROUTE_JOUR, prefixes: [ROUTE_JOUR, ...détails] }` ; `pageSuivante(href): NavPage | null`.
- `appelDuJour({ peseePerimee, profilModifie }): 'poids' | 'chiffres' | null` remplace `destinationAuDemarrage` (pesée d'abord).
- `encartDeLEcran(ROUTE_JOUR, …)` rend le drapeau le plus prioritaire des quatre détails, sinon la progression.
- `resumeDuJour(metrics, profile, suivi, aujourdhui): { repere: { kcal, min, max, releve: boolean }, manger: { proteines: number }, bouger: { seances: number, quotidien: string }, poids: { actuel: number, cible: number | null, joursDepuis: number | null }, depense: number }`.

- [ ] Tests d'abord pour chacune (profil de référence des tests existants ; maintien ; aucune pesée → `joursDepuis: null`), les voir échouer, implémenter, les voir passer.

### Task 4 : Les composants de base

**Files:** Rewrite `apps/app/src/components/ui/primitives.tsx`, `Page.tsx`, `Chiffre.tsx`, `OptionButton(.web).tsx`, `StatTile.tsx`, `Ligne.tsx`, `Overline.tsx`, `Repliable.tsx`, `CalculPrompt.tsx` · Create `ui/Bloc.tsx`, `ui/Carte.tsx`, `ui/Jauge.tsx`, `layout/EnTeteDetail.tsx`, `ui/Soleil.tsx` · Modify `layout/AppHeader.tsx`, `layout/BarreSections.tsx`

**Produces:** `<Bloc surtitre valeur unite? ton="fort|soleil">phrase</Bloc>` (l'objet signature, un par écran) ; `<Carte ton="surface|soleil|accent|sauge" href?>` ; `<Jauge part couleur?>` ; `<EnTeteDetail titre />` (retour « Aujourd'hui ») ; `<Soleil />` (disque décoratif, `aria-hidden`).

- [ ] Plus aucune bordure fine sur les cartes ; rayons `carte` / `bloc` ; cibles tactiles ≥ 44 px ; focus visible conservé.

### Task 5 : La navigation et « Aujourd'hui »

**Files:** Create `apps/app/app/(tabs)/aujourdhui.tsx`, `src/components/screens/JourScreen.tsx` · Modify `(tabs)/_layout.tsx`, `app/index.tsx`, `src/lib/demarrage(.web).ts`, `layout/ResultScreen.tsx`, `screens/ProfilForm.tsx`, `tools/build-seo.ts`, `tools/build-sw.ts` · Delete `layout/ResultTabs.tsx`

- [ ] « Aujourd'hui » suit l'ordre de la spec (date, repère, trois cartes, ligne dépense, encart) ; une seule carte porte un appel.
- [ ] Démarrage natif → `ROUTE_JOUR` ; `/` propose « Reprendre » ; `start_url` et précache sur `/aujourdhui` ; enregistrement du profil → `ROUTE_JOUR`.

### Task 6 : Les quatre détails

**Files:** Rewrite `screens/AlimentationScreen.tsx`, `BougerScreen.tsx`, `PoidsScreen.tsx`, `MetabolismeScreen.tsx` et leurs cartes (`RecipesCard`, `NeatCard`, `WeekPlanCard`, `SuiviCard`, `CourbePoids`, `ProjectionChart`, `RappelsLien`, `EncartCours`, `SuiteEcran`) · Delete `ui/SousOnglets.tsx`, `ui/Hero.tsx`, `ui/Cadran.tsx`, `layout/ColonnesResultat.tsx` si plus employés

- [ ] Chaque page : `EnTeteDetail`, un `Bloc`, les sections dans l'ordre de la spec, `SuiteEcran` vers `pageSuivante`.
- [ ] Contrôle de l'annexe de la spec, ligne à ligne, sur le HTML exporté et à l'écran.

### Task 7 : Les autres écrans

**Files:** `app/index.tsx`, `(tabs)/profil.tsx`, `app/reglages.tsx`, `app/confidentialite.tsx`, `app/recettes/*`, `app/comprendre/*`, `app/+not-found.tsx`, `screens/EcranErreur.tsx`, `screens/ProfilForm.tsx`, `RappelsCard`, `ApparenceCard`, `DonneesCard`, `recette/*`, `ui/illustrations/*`, `ui/doodles/*`, `ui/HomeIllustration.tsx`

- [ ] Mêmes composants de base, mêmes contenus ; illustrations recolorées par la palette ou retirées.

### Task 8 : Icône, lancement, partage, manifeste

**Files:** `tools/build-icons.ts`, `tools/build-og.ts`, `apps/app/app.config.js`, `tools/build-seo.ts`, `apps/app/app/+html.tsx`

- [ ] Couleurs lues dans `tokens.ts` ; plus aucun `#084684` ni indigo ; `bun run generate`.

### Task 9 : La CI et les contrôles d'export

**Files:** `.github/workflows/ci.yml` (accord donné), `tools/verifie-export.ts`

- [ ] Contrôles réécrits pour le nouveau parcours : les quatre liens de la barre sur chaque page de section, le lien « suite » sur chaque détail, les libellés et la police nouveaux ; `bun test packages` → `bun run test` ; commentaires NativeWind mis à jour.
- [ ] Rejouer chaque bloc `run` en local.

### Task 10 : Vérification à l'écran

- [ ] Export web ; captures à 320, 360, 390 et 1280 px, clair et sombre, des treize pages ; lecture de chacune ; bascule de thème ; hors ligne ; export Android et iOS ; prebuild dans une copie.

### Task 11 : Le ménage

- [ ] Exports, composants, icônes, jetons, textes et dépendances inutilisés, constatés à l'outil puis supprimés ; commentaires racontant l'ancienne interface retirés ; `AGENTS.md` réécrit pour les règles d'interface ; `ROADMAP.md` → `docs/`, `AUDIT.md` → `docs/historique/`.

### Task 12 : La documentation

- [ ] `docs/calculs.md`, `architecture.md`, `design.md` (neuf), `pieges.md`, `exploitation.md`, `historique/` ; README d'une page avec deux captures ; tous les renvois (`AGENTS.md`, commentaires, `store/`) suivent.
- [ ] Vérification finale complète, comme en tâche 10, plus les deux clones à lockfile figé.
