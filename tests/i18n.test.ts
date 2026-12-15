import { describe, expect, it } from 'vitest';
import { CARDS, HEROES } from '../src/engine/data';
import { deckProblems } from '../src/engine/engine';
import { en } from '../src/i18n/en';
import * as fr from '../src/i18n/fr';
import { cardName, fromEngine, setLang, t } from '../src/i18n';

const params = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
const kwIn = (text: string, kws: Record<string, string>) => Object.keys(kws).filter(k => new RegExp(`(^|[^\\p{L}])${k}(?![\\p{L}])`, 'u').test(text));

describe('langues', () => {
  it('chaque carte et chaque héros a son texte anglais', () => {
    for (const id of Object.keys(CARDS)) expect(en.cards[id]?.name && en.cards[id]?.text, id).toBeTruthy();
    for (const id of Object.keys(HEROES) as (keyof typeof HEROES)[]) expect(en.heroes[id].passive).toBeTruthy();
  });

  it('les textes anglais gardent les mêmes paramètres {x} que le français', () => {
    for (const k of Object.keys(fr.ui) as (keyof typeof fr.ui)[]) expect(params(en.ui[k]), k).toEqual(params(fr.ui[k]));
  });

  it('les mots-clés en gras sont les mêmes sur une carte dans les deux langues', () => {
    for (const id of Object.keys(CARDS)) expect(kwIn(en.cards[id].text, en.keywords).length, id).toBe(kwIn(fr.cards[id].text, fr.keywords).length);
  });

  it('les messages du moteur sont traduits', () => {
    setLang('en');
    expect(fromEngine('Pas assez d’énergie')).toBe('Not enough energy');
    expect(fromEngine('La Sentinelle intercepte !')).toBe('The Sentinel intercepts!');
    const theft = [...HEROES.colosse.deck.slice(0, 11), 'dague'];
    expect(fromEngine(deckProblems('colosse', theft)[0])).toBe('Dagger is exclusive to The Assassin.');
    expect(fromEngine(deckProblems('colosse', HEROES.colosse.deck.slice(0, 11))[0])).toBe('A deck must contain 12 cards (11 right now).');
    expect(cardName('eclair')).toBe('Lightning');
    setLang('fr');
    expect(t('menu.play')).toBe('Jouer');
    expect(cardName('eclair')).toBe('Éclair');
  });
});
