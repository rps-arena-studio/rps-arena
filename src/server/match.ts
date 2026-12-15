// Arbitre des parties en ligne. Pur (aucun accès réseau, aucun DOM) : la fonction serveur
// (supabase/functions/match) lit la base, appelle `advance`, puis enregistre le résultat.
// Tout ce qui décide d'une partie est ici, et testé dans tests/server.test.ts.
//
// Principe : l'état complet (mains, pioches, graine, pièges) ne quitte jamais le serveur.
// Chaque joueur reçoit une vue où les informations cachées sont masquées (`viewFor`).

import { mulligan, newGame, resolveRound, sanitizeChoice, startRound } from '../engine/engine';
import { nextRandom } from '../engine/rng';
import { HEROES } from '../engine/data';
import {
  RULES, SYMS, TIMING, other,
  type Choice, type GameState, type HeroId, type PlayerState, type Side, type Step, type Sym, type Target,
} from '../engine/types';

/**
 * Calendrier d'une partie en ligne (millisecondes). Les mêmes valeurs sont recopiées dans la
 * migration SQL (fonctions submit_choice / submit_mulligan) : un test vérifie qu'elles concordent.
 */
export const ONLINE = {
  /** Face-à-face des héros avant le mulligan. */
  introMs: 3500,
  /** Temps pour choisir les cartes à remplacer. */
  mulliganMs: RULES.mulliganSeconds * 1000,
  /** Après le mulligan : animation des cartes remplacées puis 3, 2, 1, Fight! */
  afterMulliganMs: 5600,
  /** Choix d'une manche, puis révélation : même rythme que contre le bot. */
  chooseMs: TIMING.choose * 1000,
  roundMs: (TIMING.choose + TIMING.reveal) * 1000,
  /** Latence tolérée : un choix envoyé juste avant la fin du chrono compte encore. */
  graceMs: 600,
} as const;

/** Carte masquée (main de l'adversaire, pioches). */
export const HIDDEN = '?';

export type Mode = 'quick' | 'ranked' | 'friendly';
export type EndReason = 'ko' | 'time' | 'forfeit';

/** État serveur d'une partie (colonne `record` de la table privée match_states). */
export interface MatchRecord {
  state: GameState;
  /** Graine des tirages d'arbitrage (symbole au hasard d'un joueur qui n'a rien choisi). */
  aux: number;
  phase: 'mulligan' | 'rounds' | 'over';
  startedAt: number;
  mullEnd: number;
  /** Début de la manche 1 (fixé à la fin du mulligan). */
  r1At: number | null;
  replaced: [number[], number[]];
  winner: Side | 'draw' | null;
  reason: EndReason | null;
}

/** Ce que les joueurs ont envoyé, lu dans la table match_inputs. */
export interface MatchInputs {
  /** Cartes à remplacer (null : rien envoyé). */
  mulligans: [unknown, unknown];
  /** Choix bruts par manche : `choices[round] = [joueur 0, joueur 1]`. */
  choices: Record<number, [unknown, unknown]>;
  /** Joueur qui a abandonné. */
  forfeit: Side | null;
  /**
   * Moment (ms) où le 2e mulligan est arrivé (colonne matches.mull_done_at). La 1re manche
   * part de là : la base de données fait le même calcul pour accepter les choix de la manche 1.
   */
  mullDoneAt?: number | null;
}

/** Une manche résolue : ce que le serveur garde (table match_rounds) et renvoie aux joueurs. */
export interface RoundLog { round: number; choices: [Choice, Choice]; steps: Step[] }

export function createRecord(opts: {
  heroes: [HeroId, HeroId]; decks: [readonly string[] | null, readonly string[] | null];
  seed: number; startedAt: number; mullEnd: number;
}): MatchRecord {
  const state = newGame(opts.heroes, opts.seed >>> 0, [opts.decks[0] ?? undefined, opts.decks[1] ?? undefined]);
  return {
    state, aux: (opts.seed ^ 0x5bd1e995) >>> 0, phase: 'mulligan', startedAt: opts.startedAt, mullEnd: opts.mullEnd,
    r1At: null, replaced: [[], []], winner: null, reason: null,
  };
}

/** Début de la manche `round` (choix), en ms. */
export const roundStart = (rec: Pick<MatchRecord, 'r1At'>, round: number) => (rec.r1At ?? Infinity) + (round - 1) * ONLINE.roundMs;
/** Fin du choix de la manche `round`, en ms. */
export const chooseEnd = (rec: Pick<MatchRecord, 'r1At'>, round: number) => roundStart(rec, round) + ONLINE.chooseMs;

// ------------------------------------------------------------------ lecture prudente des envois

const isSym = (x: unknown): x is Sym => typeof x === 'string' && (SYMS as readonly string[]).includes(x);
const isIdx = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < 64;

/** Choix envoyé par un joueur, nettoyé (tout ce qui est bizarre est ignoré). Sans symbole : null. */
export function parseChoice(raw: unknown): (Omit<Choice, 'sym'> & { sym?: Sym }) | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const t = r.target as Record<string, unknown> | undefined;
  const target: Target = t && t.type === 'unit' && Number.isInteger(t.uid) ? { type: 'unit', uid: t.uid as number } : { type: 'hero' };
  const out: Omit<Choice, 'sym'> & { sym?: Sym } = { target };
  if (isSym(r.sym)) out.sym = r.sym;
  if (isIdx(r.card)) out.card = r.card;
  if (isIdx(r.unit)) out.unit = r.unit;
  if (isIdx(r.slot)) out.slot = r.slot;
  if (isSym(r.trapSym)) out.trapSym = r.trapSym;
  if (r.ult === true) out.ult = true;
  return out;
}

export function parseMulligan(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(isIdx))].slice(0, RULES.maxHand);
}

// ------------------------------------------------------------------ avancement

/**
 * Fait avancer la partie jusqu'à `now` : fin du mulligan, puis chaque manche dont le chrono
 * est écoulé. Ne touche pas à `rec` : renvoie un nouvel enregistrement et les manches résolues.
 * Déterministe : mêmes entrées, même résultat (le serveur peut rejouer sans risque).
 */
export function advance(rec0: MatchRecord, inputs: MatchInputs, now: number): { rec: MatchRecord; rounds: RoundLog[]; changed: boolean } {
  const rec = structuredClone(rec0);
  const rounds: RoundLog[] = [];
  let changed = false;
  if (rec.phase === 'over') return { rec, rounds, changed };

  if (inputs.forfeit === 0 || inputs.forfeit === 1) {
    end(rec, other(inputs.forfeit), 'forfeit');
    return { rec, rounds, changed: true };
  }

  if (rec.phase === 'mulligan') {
    const both = inputs.mulligans[0] != null && inputs.mulligans[1] != null;
    if (both || now >= rec.mullEnd + ONLINE.graceMs) {
      for (const s of [0, 1] as Side[]) {
        const m = inputs.mulligans[s];
        rec.replaced[s] = m == null ? [] : mulligan(rec.state, s, parseMulligan(m));
        rec.state.players[s].mulliganDone = true;
      }
      const closedAt = both ? Math.min(inputs.mullDoneAt ?? now, rec.mullEnd) : rec.mullEnd;
      rec.r1At = closedAt + ONLINE.afterMulliganMs;
      rec.phase = 'rounds';
      changed = true;
    }
  }

  while (rec.phase === 'rounds' && now >= chooseEnd(rec, rec.state.round) + ONLINE.graceMs) {
    const r = rec.state.round;
    const raw = inputs.choices[r] ?? [null, null];
    const picked = ([0, 1] as Side[]).map(s => {
      const c = parseChoice(raw[s]);
      const aux = { seed: rec.aux };
      const sym = c?.sym ?? SYMS[Math.floor(nextRandom(aux) * 3)];
      if (!c?.sym) rec.aux = aux.seed;
      return { ...(c ?? { target: { type: 'hero' } as Target }), sym } as Choice;
    }) as [Choice, Choice];
    // Les choix tels que le moteur les a acceptés (cartes injouables retirées).
    const accepted: [Choice, Choice] = [sanitizeChoice(rec.state, 0, picked[0]), sanitizeChoice(rec.state, 1, picked[1])];
    const steps = resolveRound(rec.state, picked);
    rounds.push({ round: r, choices: accepted, steps });
    changed = true;
    if (rec.state.winner !== null) {
      const ko = rec.state.players.some(p => p.hp <= 0);
      end(rec, rec.state.winner, ko ? 'ko' : 'time');
    } else startRound(rec.state);
  }
  return { rec, rounds, changed };
}

function end(rec: MatchRecord, winner: Side | 'draw', reason: EndReason) {
  rec.phase = 'over';
  rec.winner = winner;
  rec.reason = reason;
  rec.state.winner = winner;
}

// ------------------------------------------------------------------ vues des joueurs

/** Ce qu'un joueur a le droit de voir de l'état des deux joueurs. */
export function redactPlayers(players: readonly [PlayerState, PlayerState], me: Side): [PlayerState, PlayerState] {
  const out = structuredClone(players) as [PlayerState, PlayerState];
  const foe = out[other(me)];
  foe.hand = foe.hand.map(() => HIDDEN);
  foe.deck = foe.deck.map(() => HIDDEN);
  // Un piège adverse posé reste secret : on sait seulement qu'il y en a un.
  foe.trap = foe.trap ? 'R' : null;
  out[me].deck = out[me].deck.map(() => HIDDEN);
  return out;
}

/** Vue d'une manche résolue pour un joueur : instantanés masqués, piège adverse non déclenché caché. */
export function redactRound(log: RoundLog, me: Side): RoundLog {
  const foe = other(me);
  const fc = log.choices[foe];
  const foeChoice: Choice = { sym: fc.sym, target: fc.target };
  if (fc.ult) foeChoice.ult = true;
  if (fc.unit !== undefined) { foeChoice.unit = fc.unit; foeChoice.slot = fc.slot; }
  if (fc.card !== undefined) foeChoice.card = fc.card;
  const choices: [Choice, Choice] = me === 0 ? [log.choices[0], foeChoice] : [foeChoice, log.choices[1]];
  return { round: log.round, choices, steps: log.steps.map(s => ({ ev: s.ev, snap: redactPlayers(s.snap, me) })) };
}

export interface MatchView {
  me: Side;
  phase: MatchRecord['phase'];
  round: number;
  state: GameState;
  startedAt: number;
  mullEnd: number;
  r1At: number | null;
  /** Mes cartes remplacées au mulligan. */
  replaced: number[];
  winner: Side | 'draw' | null;
  reason: EndReason | null;
}

export function viewFor(rec: MatchRecord, me: Side): MatchView {
  const state: GameState = { ...rec.state, players: redactPlayers(rec.state.players, me), seed: 0 };
  return {
    me, phase: rec.phase, round: rec.state.round, state, startedAt: rec.startedAt, mullEnd: rec.mullEnd, r1At: rec.r1At,
    replaced: rec.replaced[me], winner: rec.winner, reason: rec.reason,
  };
}

// ------------------------------------------------------------------ divers

/** Héros valide (le reste de la validation des decks est fait par le moteur, qui remplace un deck invalide). */
export const isHero = (h: unknown): h is HeroId => typeof h === 'string' && h in HEROES;
