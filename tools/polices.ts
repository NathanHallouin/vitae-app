/**
 * Les trois coupes de caractères de l'application.
 *
 * Isolées ici parce que deux scripts en ont besoin — celui qui les recopie et celui qui écrit le
 * service worker — et qu'importer l'un depuis l'autre déclencherait sa copie au passage.
 *
 * Elles sont nommées à deux autres endroits, et une coupe ajoutée doit l'être partout :
 * `apps/app/global.css` (une famille par graisse), `apps/app/src/lib/polices.ts` pour le
 * chargement natif, et `apps/app/app/+html.tsx` pour les `@font-face` du site. Rien ne vérifie
 * l'accord : une divergence fait retomber l'interface sur la police système, sans erreur.
 *
 * Trois coupes d'une seule famille, la Bricolage Grotesque : 400 pour le texte, 600 pour les
 * libellés, 800 pour les titres et les chiffres. Ses chiffres n'ont pas tous la même largeur ; là
 * où des nombres s'alignent en colonne, `Chiffre` demande les chiffres tabulaires.
 */
export const POLICES = [
  { famille: 'bricolage-grotesque', fichier: 'BricolageGrotesque_400Regular' },
  { famille: 'bricolage-grotesque', fichier: 'BricolageGrotesque_600SemiBold' },
  { famille: 'bricolage-grotesque', fichier: 'BricolageGrotesque_800ExtraBold' },
] as const;
