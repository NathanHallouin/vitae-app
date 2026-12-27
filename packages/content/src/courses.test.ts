/**
 * L'analyseur de la liste de courses, confronté aux vraies recettes.
 *
 * Les tests du métier le tiennent sur des lignes choisies ; celui-ci le tient sur les 477 lignes
 * du catalogue, et sur celles qu'on écrira demain. Une recette nouvelle qui emploie une tournure
 * que l'analyseur lit mal le dit ici, avant d'envoyer quelqu'un acheter « 2 de 180 g ».
 *
 * Quand ce test échoue, c'est l'analyseur qu'on ajuste — jamais la recette, sauf faute réelle.
 *
 * `bun test`
 */

import { describe, expect, test } from 'bun:test';
import { lireLigne, listeDeCourses } from '@vitae/core/courses';
import { getAllRecipes, platsACuisiner } from './index';

const RECETTES = getAllRecipes();
const LIGNES = RECETTES.flatMap((r) => r.ingredients.map((ligne) => ({ slug: r.slug, ligne })));

describe('les lignes du catalogue', () => {
  test('toute ligne qui commence par un chiffre est lue en entier', () => {
    const mal = LIGNES.filter(({ ligne }) => /^\d/.test(ligne)).filter(({ ligne }) => {
      const lue = lireLigne(ligne);
      return !lue || lue.nom.trim() === '' || !(lue.quantite > 0);
    });
    expect(mal).toEqual([]);
  });

  test('toute autre ligne est rangée parmi ce qui ne se compte pas', () => {
    const mal = LIGNES.filter(({ ligne }) => !/^\d/.test(ligne)).filter(
      ({ ligne }) => lireLigne(ligne) !== null,
    );
    expect(mal).toEqual([]);
  });

  test('un nom ne se réduit jamais à un mot de liaison ou à une unité', () => {
    const vides = new Set(['de', 'd', 'du', 'des', 'a', 'la', 'le', 'g', 'kg', 'ml', 'cl', 'l']);
    const mal = LIGNES.filter(({ ligne }) => {
      const lue = lireLigne(ligne);
      return lue !== null && vides.has(lue.nom);
    });
    expect(mal).toEqual([]);
  });
});

describe('la liste du catalogue entier', () => {
  const plats = RECETTES.map((r) => ({
    slug: r.slug,
    titre: r.titre,
    portions: r.portions,
    portionsRecette: r.portions,
    ingredients: r.ingredients,
  }));

  test('se construit sans lever, et sans article vide', () => {
    const liste = listeDeCourses(plats);
    const articles = [...liste.comptes, ...liste.divers];
    expect(articles.length).toBeGreaterThan(50);
    expect(articles.filter((a) => a.texte.trim() === '' || a.recettes.length === 0)).toEqual([]);
    expect(new Set(articles.map((a) => a.cle)).size).toBe(articles.length);
  });

  test('une recette seule rend ses lignes comptées telles qu’elle les écrit', () => {
    // À portions égales, rien n'est additionné entre recettes : ce que la liste montre doit être
    // ce que la fiche montre, à l'ordre près — sauf quand la recette cite deux fois un ingrédient.
    for (const p of plats) {
      const attendues = p.ingredients.filter((l) => /^\d/.test(l));
      const cles = attendues.map((l) => {
        const lue = lireLigne(l);
        return `${lue?.famille}|${lue?.nom}`;
      });
      if (new Set(cles).size !== cles.length) continue;
      const rendues = listeDeCourses([p]).comptes.map((a) => a.texte);
      expect([...rendues].sort()).toEqual([...attendues].sort());
    }
  });
});

describe('les plats de la liste, croisés avec le catalogue', () => {
  test('chaque plat prend son titre, ses portions d’origine et ses ingrédients', () => {
    const [chili] = platsACuisiner([{ slug: 'chili-con-carne', portions: 6 }]);
    expect(chili).toMatchObject({ slug: 'chili-con-carne', titre: 'Chili con carne', portions: 6 });
    expect(chili.portionsRecette).toBeGreaterThan(0);
    expect(chili.ingredients.length).toBeGreaterThan(3);
  });

  test('une recette disparue du catalogue est ignorée, sans emporter les autres', () => {
    const plats = platsACuisiner([
      { slug: 'recette-retiree', portions: 2 },
      { slug: 'chili-con-carne', portions: 4 },
    ]);
    expect(plats.map((p) => p.slug)).toEqual(['chili-con-carne']);
  });
});
