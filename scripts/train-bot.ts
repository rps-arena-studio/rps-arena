// Apprend les poids de la fonction de valeur du bot : `npx vite-node scripts/train-bot.mjs [parties] [tours]`.
// À relancer après un changement de règles ou de chiffres. À chaque tour, le bot joue contre lui-même,
// puis on ajuste les poids (régression logistique) pour mieux prédire le vainqueur de ces parties.
import { aiChoose, aiMulligan, LEVELS } from '../src/engine/ai';
import { features } from '../src/engine/ai-value';
import { WEIGHTS } from '../src/engine/ai-weights';
import { mulligan, newGame, resolveRound, startRound } from '../src/engine/engine';
import { type HeroId } from '../src/engine/types';

const heroes: HeroId[] = ['colosse', 'assassin', 'druide'];
// Un peu d'instinct pour visiter des positions variées.
const level = { ...LEVELS.difficile, worlds: 1, instinct: 0.15, blur: 0.05 };
const w = WEIGHTS as number[]; // modifiés sur place : le bot du tour suivant les utilise

const rows: number[][] = [], results: number[] = [], biases: number[] = [];
/** Entraîne le bot et renvoie les nouveaux poids. */
export function train(games: number, turns: number): number[] {
  for (let turn = 0; turn < turns; turn++) {
    const t0 = Date.now();
    // On ne garde que les parties des deux derniers tours.
    if (turn > 1) { const cut = rows.length >> 1; rows.splice(0, cut); results.splice(0, cut); biases.splice(0, cut); }
    for (let n = 0; n < games; n++) {
      const seed = turn * 1e6 + n + 1;
      const hs = [heroes[n % 3], heroes[Math.floor(n / 3) % 3]] as [HeroId, HeroId];
      const g = newGame(hs, seed);
      const rng = { seed: seed * 31 + 7 };
      mulligan(g, 0, aiMulligan(g, 0)); mulligan(g, 1, aiMulligan(g, 1));
      while (g.winner === null) {
        resolveRound(g, [aiChoose(g, 0, level, rng), aiChoose(g, 1, level, rng)], false);
        if (g.winner === null) { rows.push(features(g, 0)); biases.push(n % 9); startRound(g); }
      }
      const y = g.winner === 'draw' ? 0.5 : g.winner === 0 ? 1 : 0;
      while (results.length < rows.length) results.push(y);
    }
    const loss = fit();
    console.log(`tour ${turn + 1} : ${rows.length} positions, erreur ${loss.toFixed(4)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  return w;
}

/** Méthode de Newton avec régularisation ; un biais par affiche de héros, non conservé. */
function fit(): number {
  const d = w.length, D = d + 9;
  const th = [...w, ...new Array<number>(9).fill(0)];
  let loss = 0;
  for (let it = 0; it < 8; it++) {
    const H = Array.from({ length: D }, (_, i) => { const r = new Array<number>(D).fill(0); r[i] = 20; return r; });
    const G = th.map(x => 20 * x);
    loss = 0;
    rows.forEach((f, k) => {
      const x = [...f, ...new Array<number>(9).fill(0)];
      x[d + biases[k]] = 1;
      let z = 0;
      for (let i = 0; i < D; i++) z += x[i] * th[i];
      const p = 1 / (1 + Math.exp(-z));
      loss -= results[k] * Math.log(p + 1e-9) + (1 - results[k]) * Math.log(1 - p + 1e-9);
      for (let i = 0; i < D; i++) if (x[i] !== 0) {
        G[i] += (p - results[k]) * x[i];
        for (let j = 0; j < D; j++) H[i][j] += p * (1 - p) * x[i] * x[j];
      }
    });
    const step = solve(H, G);
    for (let i = 0; i < D; i++) th[i] -= step[i];
  }
  for (let i = 0; i < d; i++) w[i] = th[i];
  return loss / rows.length;
}

function solve(A: number[][], b: number[]): number[] {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const k = M[r][c] / M[c][c];
      for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    x[i] = M[i][n];
    for (let j = i + 1; j < n; j++) x[i] -= M[i][j] * x[j];
    x[i] /= M[i][i];
  }
  return x;
}
