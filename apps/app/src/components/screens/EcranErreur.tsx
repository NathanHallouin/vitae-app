import { ECRAN_ERREUR } from '@vitae/core/constants';
import { todayISO } from '@vitae/core/date';
import { nomDeFichier, sauvegarderLeStockage } from '@vitae/core/sauvegarde';
import type { ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button } from '@/components/ui/primitives';
import Titre from '@/components/ui/Titre';
import { exporter } from '@/lib/sauvegarde';

/**
 * L'écran de secours : réessayer, et mettre ses données à l'abri.
 *
 * Sans lui, une erreur de rendu laissait une page blanche sur le site et fermait l'application en
 * natif — au moment précis où les pesées, elles, sont intactes mais hors d'atteinte.
 *
 * **Il ne dépend d'aucun fournisseur**, ni du profil ni du thème : ils sont dans l'arbre qui vient
 * de tomber. Les données se lisent donc dans le stockage, et les couleurs passent par les classes.
 *
 * Le message technique est affiché, en petit. L'application n'envoie de rapport d'erreur à
 * personne, et ne doit pas le faire ; ce texte est la seule trace qu'on puisse nous rapporter.
 */
export default function EcranErreur({ error, retry }: ErrorBoundaryProps) {
  const [message, setMessage] = useState('');

  const sortir = async () => {
    const aujourdhui = todayISO();
    try {
      const fait = await exporter(sauvegarderLeStockage(aujourdhui), nomDeFichier(aujourdhui));
      setMessage(fait ? ECRAN_ERREUR.exporte : '');
    } catch {
      setMessage(ECRAN_ERREUR.exportEchoue);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-bg"
      contentContainerClassName="flex-grow items-center justify-center p-6"
    >
      <View role="main" className="w-full max-w-[420px] gap-4">
        <Titre niveau={1} className="font-display text-h3 text-ink">
          {ECRAN_ERREUR.titre}
        </Titre>
        <Text className="font-sans text-base leading-[22px] text-muted">{ECRAN_ERREUR.texte}</Text>
        <View className="flex-row flex-wrap gap-3">
          <Button variant="contained" onPress={retry}>
            {ECRAN_ERREUR.reessayer}
          </Button>
          <Button variant="outlined" onPress={sortir}>
            {ECRAN_ERREUR.exporter}
          </Button>
        </View>
        <Text accessibilityLiveRegion="polite" className="font-sans text-small text-ink">
          {message}
        </Text>
        <Text className="font-sans text-caption text-muted2">{error.message}</Text>
      </View>
    </ScrollView>
  );
}
