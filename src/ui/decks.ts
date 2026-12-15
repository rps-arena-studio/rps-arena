import { deckProblems } from '../engine/engine';
import { CARDS, HEROES } from '../engine/data';
import { RULES, type HeroId } from '../engine/types';
import { cardName, hero, t } from '../i18n';

// Decks du joueur, sauvegardés dans le navigateur (localStorage) en attendant les comptes en ligne.

export interface SavedDeck { id: string; name: string; hero: HeroId; cards: string[]; skin?: string }

const KEY = 'rps-arena:decks';
export const HERO_IDS: HeroId[] = ['colosse', 'assassin', 'druide'];

function starter(id: HeroId): SavedDeck {
  return { id: 'start-' + id, name: t('deck.starter', { hero: hero(id).short }), hero: id, cards: [...HEROES[id].deck] };
}

export function loadDecks(): SavedDeck[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null') as SavedDeck[] | null;
    if (Array.isArray(raw) && raw.length) return raw.filter(d => HEROES[d.hero] && Array.isArray(d.cards));
  } catch { /* sauvegarde illisible : on repart des decks de départ */ }
  return HERO_IDS.map(starter);
}

export function saveDecks(decks: SavedDeck[]) {
  try { localStorage.setItem(KEY, JSON.stringify(decks)); } catch { /* stockage indisponible */ }
}

export const isValid = (d: SavedDeck) => deckProblems(d.hero, d.cards).length === 0;

/** Cartes qu'un héros peut mettre dans son deck : universelles + les siennes. */
export const poolFor = (hero: HeroId) => Object.values(CARDS).filter(c => !c.hero || c.hero === hero)
  .sort((a, b) => a.cost - b.cost || cardName(a.id).localeCompare(cardName(b.id)));

export const copies = (cards: readonly string[], id: string) => cards.filter(c => c === id).length;
export const canAdd = (d: SavedDeck, id: string) =>
  d.cards.length < RULES.deckSize && copies(d.cards, id) < RULES.maxCopies && (!CARDS[id].hero || CARDS[id].hero === d.hero);

export function newDeckId() { return 'd' + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
