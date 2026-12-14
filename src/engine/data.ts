import type { CardDef, HeroDef, HeroId } from './types';

// Contenu du prototype v0.1. Toutes les valeurs sont des points de départ à tester.

export const CARDS: Record<string, CardDef> = {
  // --- Universelles ---
  golem: {
    id: 'golem', name: 'Golem', kind: 'unit', cost: 3,
    text: 'Résonance Pierre : +2 dégâts quand tu gagnes avec Pierre.',
    unit: { sym: 'R', hp: 6, ability: 'golem' },
  },
  dryade: {
    id: 'dryade', name: 'Dryade', kind: 'unit', cost: 2,
    text: 'Résonance Feuille : soigne ton héros de 3 quand tu gagnes avec Feuille.',
    unit: { sym: 'P', hp: 4, ability: 'dryade' },
  },
  faucheur: {
    id: 'faucheur', name: 'Faucheur', kind: 'unit', cost: 3,
    text: "Résonance Ciseaux : 2 dégâts à l'unité adverse la plus faible (sinon au héros).",
    unit: { sym: 'S', hp: 4, ability: 'faucheur' },
  },
  sentinelle: {
    id: 'sentinelle', name: 'Sentinelle', kind: 'unit', cost: 2,
    text: 'Garde : les attaques du duel qui visent ton héros la frappent d’abord (pas les sorts ni les pièges).',
    unit: { sym: null, hp: 5, ability: 'sentinelle' },
  },
  eclair: {
    id: 'eclair', name: 'Éclair', kind: 'spell', cost: 1,
    text: '2 dégâts à ta cible, quel que soit le duel.',
  },
  bouclier: {
    id: 'bouclier', name: 'Bouclier', kind: 'spell', cost: 1,
    text: 'Ton héros subit 3 dégâts de moins du duel de cette manche.',
  },
  feinte: {
    id: 'feinte', name: 'Feinte', kind: 'spell', cost: 2,
    text: 'Si le duel est une égalité, tu le gagnes.',
  },
  embuscade: {
    id: 'embuscade', name: 'Embuscade', kind: 'trap', cost: 2, needsSym: true,
    text: "Piège un symbole secret. Quand l'adversaire le joue, il subit 3 dégâts.",
  },
  // --- Colosse ---
  charge: {
    id: 'charge', name: 'Charge brutale', kind: 'spell', cost: 2, hero: 'colosse',
    text: '+4 dégâts si tu gagnes ce duel.',
  },
  carapace: {
    id: 'carapace', name: 'Carapace', kind: 'relic', cost: 2, hero: 'colosse',
    text: 'Relique : ton héros subit 1 dégât de moins, toute la partie.',
  },
  // --- Assassin ---
  dague: {
    id: 'dague', name: 'Dague', kind: 'spell', cost: 1, hero: 'assassin', needsUnitTarget: true,
    text: '3 dégâts à l’unité adverse ciblée.',
  },
  jumelles: {
    id: 'jumelles', name: 'Lames jumelles', kind: 'relic', cost: 2, hero: 'assassin',
    text: 'Relique : quand tu gagnes en visant une unité, 1 dégât au héros adverse aussi.',
  },
  // --- Druide ---
  ronces: {
    id: 'ronces', name: 'Ronces', kind: 'spell', cost: 2, hero: 'druide',
    text: "Si tu perds ce duel, l'adversaire subit 2 dégâts.",
  },
  bosquet: {
    id: 'bosquet', name: 'Bosquet', kind: 'relic', cost: 2, hero: 'druide',
    text: 'Relique : tes unités régénèrent 1 PV par manche.',
  },
};

const UNIVERSAL = ['golem', 'dryade', 'faucheur', 'sentinelle', 'eclair', 'bouclier', 'feinte', 'embuscade'];

export const HEROES: Record<HeroId, HeroDef> = {
  colosse: {
    id: 'colosse', name: 'Le Colosse', sym: 'R', hp: 22,
    passive: 'Granit : +2 dégâts avec Pierre. Écrasement : si ta victoire avec Pierre tue une unité, le surplus de dégâts touche le héros adverse.',
    ultName: 'Séisme',
    ultText: '3 dégâts à toutes les unités adverses et 2 au héros adverse.',
    deck: [...UNIVERSAL, 'charge', 'charge', 'carapace', 'golem'],
  },
  assassin: {
    id: 'assassin', name: "L'Assassin", sym: 'S', hp: 22,
    passive: 'Lame : +2 dégâts avec Ciseaux. Élan : +1 dégât par victoire consécutive (max +3).',
    ultName: 'Exécution',
    ultText: 'Si tu gagnes ce duel : dégâts ×2, ignore Garde et Bouclier.',
    deck: [...UNIVERSAL, 'dague', 'dague', 'jumelles', 'faucheur'],
  },
  druide: {
    id: 'druide', name: 'Le Druide', sym: 'P', hp: 22,
    passive: 'Sève : +2 dégâts avec Feuille. Une égalité te soigne de 1 et donne +1 énergie.',
    ultName: 'Floraison',
    ultText: 'Soigne 8 PV et invoque une Dryade gratuite.',
    deck: [...UNIVERSAL, 'ronces', 'ronces', 'bosquet', 'dryade'],
  },
};
