/**
 * Accès aux recettes, identique sur le site et dans l'application native.
 *
 * Les fonctions sont synchrones : tout est déjà compilé dans `recettes.generated.ts` au moment du
 * build. C'est ce qui permet à l'écran d'une recette de s'ouvrir sans état de chargement, donc
 * sans le scintillement qui trahit une application non native.
 *
 * Elles restent compatibles avec un `await` côté serveur : `await` sur une valeur simple la rend
 * telle quelle, et les pages du site n'ont pas eu à changer de forme.
 */

import type { PlatACuisiner } from '@vitae/core/courses';
import { type Ingredient, type Recipe as PlatSuggere, platMaison } from '@vitae/core/recipes';
import { RECETTES } from './recettes.generated';
import type { Recipe } from './types';

export {
  adressePhoto,
  LARGEURS_PHOTO,
  nombreDePhotos,
  type PhotoRecette,
  photoDe,
  RAPPORT_PHOTO,
  srcset,
} from './photos';
export {
  aDesCriteres,
  aplatir,
  type Criteres,
  chercherRecettes,
  DUREES,
  favorisConnus,
  MOMENTS,
  type Moment,
  TRIS,
  type Tri,
} from './recherche';
export type { Block, Recipe, RecipeMeta } from './types';
export { dureeISO, dureeTotale } from './types';
export { RECETTES };

const PAR_SLUG = new Map(RECETTES.map((r) => [r.slug, r]));

export function getRecipe(slug: string): Recipe | null {
  return PAR_SLUG.get(slug) ?? null;
}

/** Toutes les recettes, de la plus récente à la plus ancienne. */
export function getAllRecipes(): Recipe[] {
  return RECETTES;
}

export function getRecipeSlugs(): string[] {
  return RECETTES.map((r) => r.slug);
}

/**
 * Les recettes de l'application, prêtes à être proposées sur l'écran « Manger ».
 *
 * C'est tout le catalogue du moteur de suggestions : il n'en a pas d'autre, et il ne peut pas
 * importer celui-ci — ce paquet dépend déjà de lui pour son format. L'appelant fait donc le pont.
 */
export function platsMaison(): PlatSuggere[] {
  return PLATS;
}

/** Calculé une fois : la liste est la même à chaque appel, et les écrans peuvent s'y fier. */
const PLATS: PlatSuggere[] = RECETTES.map((r) =>
  platMaison({
    slug: r.slug,
    title: r.titre,
    kcal: r.kcal,
    prot: r.proteines,
    slot: r.moment,
    // Le frontmatter est vérifié à la compilation contre les unions du moteur : la conversion
    // ici ne peut pas rencontrer de valeur inconnue.
    base: r.base as PlatSuggere['base'],
    contient: r.contient as Ingredient[],
  }),
);

/**
 * Les plats d'une liste de courses, avec ce qu'il faut pour en additionner les ingrédients.
 *
 * La liste enregistrée ne garde que des slugs et des portions ; les ingrédients se relisent ici à
 * chaque fois, si bien qu'une recette corrigée corrige la liste. Une recette retirée du catalogue
 * depuis est ignorée : son slug reste dans le stockage sans gêner personne.
 */
export function platsACuisiner(plats: { slug: string; portions: number }[]): PlatACuisiner[] {
  return plats.flatMap(({ slug, portions }) => {
    const recette = getRecipe(slug);
    if (!recette) return [];
    return [
      {
        slug,
        titre: recette.titre,
        portions,
        portionsRecette: recette.portions,
        ingredients: recette.ingredients,
      },
    ];
  });
}
