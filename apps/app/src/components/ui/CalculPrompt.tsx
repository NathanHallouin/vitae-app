import { ETAT_VIDE } from '@vitae/core/constants';
import { Text, View } from 'react-native';
import Bloc from './Bloc';
import { Button } from './primitives';

/**
 * Ce qu'une page de détail affiche à la place des chiffres quand aucun profil n'est enregistré.
 *
 * Il montre la forme de ce qui manque : le même bloc de réponse qu'une page remplie, avec un tiret
 * à la place du nombre. Une page vide ressemble ainsi à une page pleine dont il manque le chiffre,
 * et non à un écran d'erreur.
 *
 * Un tiret plutôt qu'un zéro : zéro est une valeur, et celle-là serait fausse.
 *
 * Le bouton est un lien (`href`) : sur le site, c'est ce qui donne à un moteur de recherche un
 * chemin de la page de résultats vide vers le questionnaire.
 */
export default function CalculPrompt({ quoi }: { quoi: string }) {
  return (
    <View>
      <Bloc surtitre={ETAT_VIDE.surtitre} valeur={ETAT_VIDE.valeur} anime={false}>
        {quoi} {ETAT_VIDE.suite}
      </Bloc>
      <Button variant="contained" size="large" className="mt-4 w-full" href="/profil">
        {ETAT_VIDE.action}
      </Button>
      <Text className="mt-3 text-center font-sans text-small text-muted2">{ETAT_VIDE.duree}</Text>
    </View>
  );
}
