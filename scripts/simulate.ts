// Simulation d'équilibrage, lancée par vitest (`npm test -- balance`).
import { aiChoose, aiMulligan, LEVELS, type Difficulty, type Level } from '../src/engine/ai';
import { mulligan, newGame, resolveRound, startRound } from '../src/engine/engine';
import { nextRandom } from '../src/engine/rng';
import { ROUND_SECONDS, SYMS, TIMING, type HeroId, type Side } from '../src/engine/types';

type Bot = Difficulty | Level | 'aleatoire';

/** Bot de mesure : réfléchit comme le niveau difficile, avec moins de tirages pour aller plus vite. */
export const MEASURE: Level = { ...LEVELS.difficile, worlds: 1 };

export function play(h: [HeroId, HeroId], bots: [Bot, Bot], seed: number) {
  const g = newGame(h, seed);
  const rng = { seed: seed * 31 + 7 };
  for (const s of [0, 1] as Side[]) if (bots[s] !== 'aleatoire') mulligan(g, s, aiMulligan(g, s));
  while (g.winner === null) {
    const cs = ([0, 1] as Side[]).map(s =>
      bots[s] === 'aleatoire'
        ? { sym: SYMS[Math.floor(nextRandom(rng) * 3)], target: { type: 'hero' as const } }
        : aiChoose(g, s, bots[s] as Difficulty | Level, rng));
    resolveRound(g, [cs[0], cs[1]], false);
    if (g.winner === null) startRound(g);
  }
  return { winner: g.winner, rounds: g.round, seconds: g.round * ROUND_SECONDS };
}

const HERO_IDS: HeroId[] = ['colosse', 'assassin', 'druide'];
const points = (w: Side | 'draw') => (w === 'draw' ? 0.5 : w === 0 ? 1 : 0);

/** Écart entre les niveaux de bot (une égalité compte pour une demi-victoire). */
export function levelScore(a: Difficulty, b: Difficulty | 'aleatoire', n: number) {
  let w = 0, rounds = 0, timeouts = 0;
  for (let i = 0; i < n; i++) {
    const r = play([HERO_IDS[i % 3], HERO_IDS[Math.floor(i / 3) % 3]], [a, b], i + 1);
    w += points(r.winner);
    rounds += r.rounds;
    if (r.rounds >= TIMING.rounds) timeouts++;
  }
  const line = `${a} vs ${b} : ${(100 * w / n).toFixed(1)} %, partie moyenne ${(rounds * ROUND_SECONDS / n).toFixed(0)} s, `
    + `${(100 * timeouts / n).toFixed(0)} % vont jusqu'à la dernière manche`;
  return { score: w / n, line };
}

/** Affiches entre héros, jouées par le bot de mesure. */
export function heroReport(n: number): string[] {
  const lines: string[] = [];
  for (const a of HERO_IDS) for (const b of HERO_IDS) {
    if (a >= b) continue;
    let w = 0;
    for (let i = 0; i < n; i++) w += points(play([a, b], [MEASURE, MEASURE], i + 1).winner);
    lines.push(`${a} vs ${b} : ${(100 * w / n).toFixed(1)} %`);
  }
  return lines;
}
