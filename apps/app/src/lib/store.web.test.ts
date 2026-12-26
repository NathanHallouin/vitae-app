/// <reference types="bun-types/test" />
/**
 * Le vrai adaptateur du site, face au contrat que `@vitae/core/storage` lui suppose.
 *
 * `storage.test.ts` vérifiait déjà qu'un échec d'écriture remonte — avec un faux support qui lève.
 * Celui du site, lui, avalait l'exception : la règle était testée et sans effet. Ce qui se vérifie
 * ici est donc la pièce réelle, pas une imitation.
 *
 * `bun run test`
 */

import { afterEach, describe, expect, test } from 'bun:test';
import { loadSuivi, saveSuivi, setProfileStore } from '@vitae/core/storage';
import { loadTheme, nativeProfileStore, saveTheme, surChangementExterne } from './store.web';

const PESEES = [{ date: '2026-12-01', poids: 64 }];
const global = globalThis as { window?: unknown };

function poserFenetre({ refuse = false }: { refuse?: boolean } = {}) {
  const data = new Map<string, string>();
  const cible = new EventTarget();
  const localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (refuse) throw new Error('QuotaExceededError');
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
  };
  global.window = {
    localStorage,
    addEventListener: cible.addEventListener.bind(cible),
    removeEventListener: cible.removeEventListener.bind(cible),
  };
  return (key: string | null) => cible.dispatchEvent(Object.assign(new Event('storage'), { key }));
}

/** Cookies bloqués : le simple accès à `window.localStorage` lève. */
function poserFenetreInterdite() {
  global.window = {
    get localStorage() {
      throw new Error('SecurityError');
    },
  };
}

afterEach(() => {
  delete global.window;
});

describe('l’écriture', () => {
  test('aboutit et se relit', () => {
    poserFenetre();
    setProfileStore(nativeProfileStore);
    expect(saveSuivi(PESEES)).toBe(true);
    expect(loadSuivi()).toEqual(PESEES);
  });

  test('dit qu’elle a échoué quand le quota est atteint', () => {
    poserFenetre({ refuse: true });
    setProfileStore(nativeProfileStore);
    expect(saveSuivi(PESEES)).toBe(false);
  });

  test('dit qu’elle a échoué quand le stockage est interdit ou absent', () => {
    setProfileStore(nativeProfileStore);
    poserFenetreInterdite();
    expect(saveSuivi(PESEES)).toBe(false);
    global.window = {};
    expect(saveSuivi(PESEES)).toBe(false);
  });
});

describe('le thème', () => {
  test('ne fait jamais tomber l’application : il est lu au chargement du module', () => {
    poserFenetreInterdite();
    expect(loadTheme()).toBe('system');
    expect(() => saveTheme('dark')).not.toThrow();
    poserFenetre({ refuse: true });
    expect(() => saveTheme('dark')).not.toThrow();
  });
});

describe('un changement venu d’un autre onglet', () => {
  test('prévient pour les données, pas pour le reste, et s’arrête quand on le demande', () => {
    const emettre = poserFenetre();
    let appels = 0;
    const arreter = surChangementExterne(() => {
      appels++;
    });

    emettre('vitae.v1.suivi');
    emettre('vitae.v1.profile');
    // `null` : le stockage entier a été vidé.
    emettre(null);
    expect(appels).toBe(3);

    emettre('vitae.v1.theme');
    emettre('autre-chose');
    expect(appels).toBe(3);

    arreter();
    emettre('vitae.v1.suivi');
    expect(appels).toBe(3);
  });
});
