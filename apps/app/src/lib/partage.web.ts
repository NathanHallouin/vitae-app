/**
 * Envoyer un texte ailleurs, sur le web.
 *
 * `navigator.share` ouvre la feuille de partage du système quand le navigateur en a une — c'est le
 * cas sur un téléphone, rarement sur un ordinateur. Sans elle, le texte est copié : l'écran le dit,
 * et l'utilisateur le colle où il veut. C'est moins direct, mais c'est ce qu'il aurait fait à la
 * main.
 *
 * Fermer la feuille sans rien choisir lève `AbortError` : ce n'est pas une panne, c'est un avis.
 * Toute autre erreur de `share` — permission refusée, contenu que la plateforme n'accepte pas —
 * retombe sur la copie plutôt que de laisser l'utilisateur sans sa liste. Si la copie échoue
 * aussi, l'erreur remonte : l'écran doit pouvoir dire que rien n'est parti.
 */
export async function partagerTexte(
  texte: string,
  titre: string,
): Promise<'partage' | 'copie' | 'annule'> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: titre, text: texte });
      return 'partage';
    } catch (erreur) {
      if (erreur instanceof DOMException && erreur.name === 'AbortError') return 'annule';
    }
  }
  await navigator.clipboard.writeText(texte);
  return 'copie';
}
