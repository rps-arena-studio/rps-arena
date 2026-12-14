// Simulation d'équilibrage : `npx vite-node scripts/simulate.ts` ou via vitest.
import { aiChoose, aiMulligan, type Difficulty } from '../src/engine/ai';
import { mulligan, newGame, resolveRound, startRound } from '../src/engine/engine';
import { nextRandom } from '../src/engine/rng';
import { ROUND_SECONDS, SYMS, TIMING, type HeroId, type Side } from '../src/engine/types';

type Bot = Difficulty | 'aleatoire';

export function play(h: [HeroId, HeroId], bots: [Bot, Bot], seed: number) {
  const g = newGame(h, seed);
  const rng = { seed: seed * 31 + 7 };
  for (const s of [0, 1] as Side[]) if (bots[s] !== 'aleatoire') mulligan(g, s, aiMulligan(g, s));
  while (g.winner === null) {
    const cs = ([0, 1] as Side[]).map(s =>
      bots[s] === 'aleatoire'
        ? { sym: SYMS[Math.floor(nextRandom(rng) * 3)], target: { type: 'hero' as const } }
        : aiChoose(g, s, bots[s] as Difficulty, rng));
    resolveRound(g, [cs[0], cs[1]]);
    if (g.winner === null) startRound(g);
  }
  return { winner: g.winner, rounds: g.round, seconds: g.round * ROUND_SECONDS };
}

export function report(n = 2000) {
  const heroes: HeroId[] = ['colosse', 'assassin', 'druide'];
  const lines: string[] = [];
  for (const [a, b] of [['difficile', 'aleatoire'], ['difficile', 'facile'], ['normal', 'facile']] as [Bot, Bot][]) {
    let w = 0, secs = 0, timeouts = 0;
    for (let i = 0; i < n; i++) {
      const hs: [HeroId, HeroId] = [heroes[i % 3], heroes[Math.floor(i / 3) % 3]];
      const r = play(hs, [a, b], i + 1);
      if (r.winner === 0) w++;
      secs += r.seconds;
      if (r.rounds >= TIMING.rounds) timeouts++;
    }
    lines.push(`${a} vs ${b} : ${(100 * w / n).toFixed(1)} % de victoires, partie moyenne ${(secs / n).toFixed(0)} s, `
      + `${(100 * timeouts / n).toFixed(0)} % vont jusqu'à la dernière manche`);
  }
  for (const a of heroes) for (const b of heroes) {
    if (a >= b) continue;
    let w = 0;
    for (let i = 0; i < n; i++) if (play([a, b], ['normal', 'normal'], i + 1).winner === 0) w++;
    lines.push(`${a} vs ${b} (bots normaux) : ${(100 * w / n).toFixed(1)} %`);
  }
  return lines;
}
