import { describe, expect, test } from 'bun:test';
import { computeMetrics } from './calc';
import { kcal } from './format';
import { dateDuJour, resumeDuJour, salutation } from './jour';

const metrics = (poids = '82', goal: 'seche' | 'maintien' = 'seche') => {
  const m = computeMetrics({
    sexe: 'homme',
    age: '36',
    taille: '180',
    poids,
    daily: 1,
    sessions: 2,
    goal,
  });
  if (!m) throw new Error('profil de test incomplet');
  return m;
};

describe('salutation', () => {
  test('suit l’heure, et la nuit se dit comme le soir', () => {
    expect(salutation(8)).toBe('Bonjour');
    expect(salutation(11)).toBe('Bonjour');
    expect(salutation(12)).toBe('Bon après-midi');
    expect(salutation(17)).toBe('Bon après-midi');
    expect(salutation(18)).toBe('Bonsoir');
    expect(salutation(2)).toBe('Bonsoir');
  });
});

describe('dateDuJour', () => {
  test('écrit le jour en toutes lettres, sans l’année', () => {
    expect(dateDuJour(new Date(2026, 11, 26))).toBe('Samedi 26 décembre');
  });
});

describe('resumeDuJour', () => {
  const base = { sessions: 2, dernier: null, cible: 76.5, aujourdhui: '2026-12-26' };

  test('le repère est l’apport conseillé, avec sa fourchette en une phrase', () => {
    const m = metrics();
    const r = resumeDuJour({ metrics: m, ...base });
    expect(r.repere.valeur).toBe(m.target);
    expect(r.repere.fourchette).toContain(kcal(m.min));
    expect(r.repere.fourchette).toContain(kcal(m.max));
  });

  test('une fourchette relevée se dit en une ligne, et seulement dans ce cas', () => {
    expect(resumeDuJour({ metrics: metrics('82', 'maintien'), ...base }).repere.releve).toBeNull();
    // 48 kg en sèche : le minimum théorique passe sous le métabolisme de base, il est relevé.
    const m = computeMetrics({
      sexe: 'femme',
      age: '36',
      taille: '160',
      poids: '48',
      daily: 0,
      sessions: 0,
      goal: 'seche',
    });
    if (!m) throw new Error('profil de test incomplet');
    expect(m.clamped || m.raised || m.belowFloor).toBe(true);
    expect(resumeDuJour({ metrics: m, ...base }).repere.releve).toContain('Manger');
  });

  test('la carte « Manger » porte les protéines du jour', () => {
    const r = resumeDuJour({ metrics: metrics(), ...base });
    expect(r.manger.valeur).toMatch(/^\d+ g$/);
    expect(r.manger.legende).toContain('protéines');
  });

  test('la carte « Bouger » dit le nombre de séances, jamais une séance du jour', () => {
    const r = resumeDuJour({ metrics: metrics(), ...base });
    expect(r.bouger.valeur).toBe('3 à 4 séances');
    expect(r.bouger.legende).toContain('semaine');
    const sans = resumeDuJour({ metrics: metrics(), ...base, sessions: 0 });
    expect(sans.bouger.valeur).toBe('Aucune séance');
  });

  test('la carte « Mon poids » montre la dernière pesée, son âge et la cible', () => {
    const r = resumeDuJour({
      metrics: metrics(),
      ...base,
      dernier: { date: '2026-12-23', poids: 81.4 },
    });
    expect(r.poids.valeur).toBe('81,4 kg');
    expect(r.poids.legende).toContain('il y a 3 jours');
    expect(r.poids.legende).toContain('76,5 kg');
  });

  test('sans pesée, la carte montre le poids du profil et le dit', () => {
    const r = resumeDuJour({ metrics: metrics(), ...base });
    expect(r.poids.valeur).toBe('82,0 kg');
    expect(r.poids.legende).toContain('jamais pesé');
  });
});
