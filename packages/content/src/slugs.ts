/**
 * Les noms de fichier qu'une recette ne peut pas porter.
 *
 * Une recette devient une page à `/recettes/<slug>`. Les pages fixes rangées au même endroit
 * prennent donc un nom que le catalogue ne doit pas réutiliser : une recette nommée `courses.md`
 * et la liste de courses produiraient toutes deux `recettes/courses.html`, et l'une écraserait
 * l'autre sans un mot — laquelle dépendrait de l'ordre de résolution du routeur.
 */
export const SLUGS_RESERVES: string[] = ['courses'];

/** Lève si le slug est pris, avec de quoi comprendre sans ouvrir ce fichier. */
export function refuserSlugReserve(slug: string): void {
  if (!SLUGS_RESERVES.includes(slug)) return;
  throw new Error(
    `Recette « ${slug} » : ce nom de fichier est réservé — « /recettes/${slug} » est la page de la liste de courses. Renommez le fichier.`,
  );
}
