import { HEROES } from './data';
import { RULES, TIMING, other, type GameState, type Side } from './types';
import { WEIGHTS } from './ai-weights';

// Fonction de valeur du bot : la probabilité de gagner depuis une position.
// Les poids sont appris sur des parties bot contre bot (`scripts/train-bot.ts`).

const SIDE_FEATURES = [
  'hp', 'hpBas', 'golem', 'dryade', 'faucheur', 'sentinelle', 'affinite', 'pvUnites',
  'carapace', 'jumelles', 'bosquet', 'energie', 'main', 'piege', 'elan',
  'ultColosse', 'ultAssassin', 'ultDruide',
] as const;
const N = SIDE_FEATURES.length;

/** Ce que vaut le côté `side`, vu en fin de manche. Uniquement des informations publiques. */
function sideFeatures(g: GameState, side: Side): number[] {
  const p = g.players[side];
  const units = (a: string) => p.units.filter(u => u.ability === a).length;
  const relic = (id: string) => (p.relics.includes(id) ? 1 : 0);
  const ult = (h: string) => (p.hero === h ? p.ult / RULES.ultMax : 0);
  return [
    p.hp / 10,
    // Les derniers PV comptent plus : à portée d'un seul coup, on est en danger.
    Math.min(p.hp, 8) / 8,
    units('golem'), units('dryade'), units('faucheur'), units('sentinelle'),
    p.units.filter(u => u.sym === HEROES[p.hero].sym).length,
    p.units.reduce((s, u) => s + u.hp, 0) / 5,
    relic('carapace'), relic('jumelles'), relic('bosquet'),
    // Ce qu'il aura au début de la manche suivante.
    Math.min(RULES.maxEnergy, p.energy + 1) / RULES.maxEnergy,
    Math.min(RULES.maxHand, p.hand.length + 1) / RULES.maxHand,
    p.trap ? 1 : 0,
    p.hero === 'assassin' ? Math.min(3, p.streak) / 3 : 0,
    ult('colosse'), ult('assassin'), ult('druide'),
  ];
}

/** Différence entre les deux camps, puis la même chose pondérée par l'approche de la fin. */
export function features(g: GameState, side: Side): number[] {
  const a = sideFeatures(g, side), b = sideFeatures(g, other(side));
  const late = 1 / Math.sqrt(Math.max(1, TIMING.rounds - g.round));
  const out = new Array<number>(2 * N);
  for (let i = 0; i < N; i++) {
    out[i] = a[i] - b[i];
    out[N + i] = out[i] * late;
  }
  return out;
}

/** Probabilité estimée que `side` gagne (0 à 1). */
export function winChance(g: GameState, side: Side, weights: readonly number[] = WEIGHTS): number {
  if (g.winner !== null) return g.winner === 'draw' ? 0.5 : g.winner === side ? 1 : 0;
  const f = features(g, side);
  let z = 0;
  for (let i = 0; i < f.length; i++) z += f[i] * weights[i];
  return 1 / (1 + Math.exp(-z));
}
