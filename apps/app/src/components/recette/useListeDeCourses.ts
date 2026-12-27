import { platsACuisiner } from '@vitae/content';
import { type Liste, listeDeCourses, type PlatACuisiner } from '@vitae/core/courses';
import { useMemo } from 'react';
import { useProfile } from '@/state/ProfileProvider';

/**
 * La liste de courses telle qu'elle s'affiche : les plats enregistrés, croisés avec le catalogue,
 * et leurs ingrédients additionnés.
 *
 * Rien de cela n'est stocké — seuls les plats et les coches le sont. Le calcul parcourt quelques
 * dizaines de lignes et ne se refait que quand les plats changent : cocher un article ne le relance
 * pas.
 */
export function useListeDeCourses(): { plats: PlatACuisiner[]; liste: Liste; articles: number } {
  const { courses } = useProfile();
  return useMemo(() => {
    const plats = platsACuisiner(courses.plats);
    const liste = listeDeCourses(plats);
    return { plats, liste, articles: liste.comptes.length + liste.divers.length };
  }, [courses.plats]);
}
