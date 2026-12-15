import sql from '../supabase/migrations/20261215140000_online.sql?raw';
import sqlTiming from '../supabase/migrations/20261215160000_mulligan_timing.sql?raw';
import core from '../supabase/functions/match/core.js?raw';
import { describe, expect, it } from 'vitest';
import { GLICKO, decay, newGlicko, rate, rateMatch } from '../src/engine/glicko2';
import { RANKED } from '../src/engine/ranks';
import { TIMING, type Choice } from '../src/engine/types';
import {
  HIDDEN, ONLINE, advance, chooseEnd, createRecord, parseChoice, parseMulligan, redactRound, viewFor,
  type MatchInputs,
} from '../src/server/match';
import { settle, type RatingRow } from '../src/server/rating';

const T0 = 1_800_000_000_000;
const fresh = (seed = 42) => createRecord({ heroes: ['colosse', 'druide'], decks: [null, null], seed, startedAt: T0, mullEnd: T0 + 18_500 });
const noInputs = (): MatchInputs => ({ mulligans: [null, null], choices: {}, forfeit: null });
/** Partie passée aux manches (mulligan fait par les deux, sans remplacement). */
function inRounds(seed = 42) {
  const r = advance(fresh(seed), { ...noInputs(), mulligans: [[], []] }, T0 + 10_000);
  expect(r.rec.phase).toBe('rounds');
  return r.rec;
}

describe('arbitre en ligne : déroulement', () => {
  it('le mulligan se ferme dès que les deux joueurs ont choisi', () => {
    const rec = fresh();
    const hand = [...rec.state.players[0].hand];
    const r = advance(rec, { ...noInputs(), mulligans: [[0], null] }, T0 + 9000);
    expect(r.changed).toBe(false);
    expect(r.rec.phase).toBe('mulligan');
    const r2 = advance(rec, { ...noInputs(), mulligans: [[0], []] }, T0 + 9000);
    expect(r2.rec.phase).toBe('rounds');
    expect(r2.rec.r1At).toBe(T0 + 9000 + ONLINE.afterMulliganMs);
    // Avec l'heure d'arrivée du 2e mulligan (enregistrée en base), la 1re manche part de là,
    // même si le serveur ne s'en aperçoit que plus tard.
    const r3 = advance(rec, { ...noInputs(), mulligans: [[0], []], mullDoneAt: T0 + 7000 }, T0 + 12_000);
    expect(r3.rec.r1At).toBe(T0 + 7000 + ONLINE.afterMulliganMs);
    expect(r2.rec.replaced).toEqual([[0], []]);
    expect(r2.rec.state.players[0].hand[0]).not.toBe(undefined);
    expect(r2.rec.state.players[0].hand.slice(1)).toEqual(hand.slice(1));
    // advance ne modifie jamais l'enregistrement reçu.
    expect(rec.phase).toBe('mulligan');
    expect(rec.state.players[0].hand).toEqual(hand);
  });

  it('sans réponse, le mulligan se ferme au chrono (rien de remplacé)', () => {
    const rec = fresh();
    expect(advance(rec, noInputs(), rec.mullEnd + ONLINE.graceMs - 1).rec.phase).toBe('mulligan');
    const r = advance(rec, noInputs(), rec.mullEnd + ONLINE.graceMs);
    expect(r.rec.phase).toBe('rounds');
    expect(r.rec.r1At).toBe(rec.mullEnd + ONLINE.afterMulliganMs);
    expect(r.rec.replaced).toEqual([[], []]);
    expect(r.rec.state.players.every(p => p.mulliganDone)).toBe(true);
  });

  it('une manche se résout seulement après la fin du chrono + la latence tolérée', () => {
    const rec = inRounds();
    const end = chooseEnd(rec, 1);
    const choices = { 1: [{ sym: 'R', target: { type: 'hero' } }, { sym: 'S', target: { type: 'hero' } }] as [unknown, unknown] };
    expect(advance(rec, { ...noInputs(), choices }, end + ONLINE.graceMs - 1).rounds).toHaveLength(0);
    const r = advance(rec, { ...noInputs(), choices }, end + ONLINE.graceMs);
    expect(r.rounds).toHaveLength(1);
    expect(r.rounds[0].round).toBe(1);
    expect(r.rounds[0].choices.map(c => c.sym)).toEqual(['R', 'S']);
    expect(r.rec.state.round).toBe(2);
    // Pierre bat Ciseaux : le Druide a perdu des PV.
    expect(r.rec.state.players[1].hp).toBeLessThan(rec.state.players[1].hp);
  });

  it('un joueur qui ne choisit rien joue un symbole au hasard, mais toujours le même (déterministe)', () => {
    const rec = inRounds(7);
    const at = chooseEnd(rec, 1) + ONLINE.graceMs;
    const a = advance(rec, noInputs(), at), b = advance(rec, noInputs(), at);
    expect(a.rounds[0].choices[0].sym).toMatch(/^[RPS]$/);
    expect(a.rounds[0].choices).toEqual(b.rounds[0].choices);
    expect(a.rec).toEqual(b.rec);
  });

  it('un choix bancal est nettoyé : symbole gardé, carte injouable ignorée', () => {
    const rec = inRounds();
    const choices = { 1: [{ sym: 'P', card: 99, unit: -1, ult: 'yes', target: { type: 'unit', uid: 999 } }, 'n\'importe quoi'] as [unknown, unknown] };
    const r = advance(rec, { ...noInputs(), choices }, chooseEnd(rec, 1) + ONLINE.graceMs);
    expect(r.rounds[0].choices[0]).toEqual({ sym: 'P', target: { type: 'hero' } });
  });

  it('rattrapage : longtemps après, toutes les manches sont jouées et la partie se termine', () => {
    const rec = inRounds(3);
    const r = advance(rec, noInputs(), T0 + 3_600_000);
    expect(r.rec.phase).toBe('over');
    expect(r.rec.winner).not.toBe(null);
    expect(['ko', 'time']).toContain(r.rec.reason);
    expect(r.rounds.length).toBeGreaterThan(0);
    expect(r.rounds.length).toBeLessThanOrEqual(TIMING.rounds);
    expect(r.rounds.map(x => x.round)).toEqual(r.rounds.map((_, i) => i + 1));
    // Une partie finie ne bouge plus.
    expect(advance(r.rec, noInputs(), T0 + 9_999_999).changed).toBe(false);
  });

  it('abandon : l\'autre joueur gagne, à tout moment', () => {
    const r = advance(fresh(), { ...noInputs(), forfeit: 0 }, T0 + 1000);
    expect(r.rec.phase).toBe('over');
    expect(r.rec.winner).toBe(1);
    expect(r.rec.reason).toBe('forfeit');
    const r2 = advance(inRounds(), { ...noInputs(), forfeit: 1 }, T0 + 20_000);
    expect(r2.rec.winner).toBe(0);
  });

  it('les manches suivent le calendrier fixe de 12 s', () => {
    const rec = inRounds();
    expect(chooseEnd(rec, 2) - chooseEnd(rec, 1)).toBe(ONLINE.roundMs);
    expect(ONLINE.roundMs).toBe((TIMING.choose + TIMING.reveal) * 1000);
  });
});

describe('arbitre en ligne : ce que chaque joueur voit', () => {
  it('ni la main, ni la pioche adverse, ni la graine', () => {
    const rec = inRounds();
    const v = viewFor(rec, 0);
    expect(v.state.seed).toBe(0);
    expect(v.state.players[0].hand).toEqual(rec.state.players[0].hand);
    expect(v.state.players[1].hand.every(c => c === HIDDEN)).toBe(true);
    expect(v.state.players[1].hand).toHaveLength(rec.state.players[1].hand.length);
    expect(v.state.players[1].deck.every(c => c === HIDDEN)).toBe(true);
    // Même ma propre pioche est masquée (l'ordre des cartes à venir est secret).
    expect(v.state.players[0].deck.every(c => c === HIDDEN)).toBe(true);
    expect(JSON.stringify(viewFor(rec, 1).state.players[0].hand)).not.toContain(rec.state.players[0].hand[0]);
  });

  it('un piège adverse reste secret, dans l\'état comme dans les étapes animées', () => {
    const rec = inRounds();
    rec.state.players[1].hand.push('embuscade');
    rec.state.players[1].energy = 5;
    const idx = rec.state.players[1].hand.length - 1;
    // Le joueur 1 pose une Embuscade sur Ciseaux ; le joueur 0 joue Pierre (le piège ne se déclenche pas).
    const choices = { 1: [{ sym: 'R' }, { sym: 'P', card: idx, trapSym: 'S' }] as [unknown, unknown] };
    const r = advance(rec, { ...noInputs(), choices }, chooseEnd(rec, 1) + ONLINE.graceMs);
    expect(r.rec.state.players[1].trap).toBe('S');
    expect(viewFor(r.rec, 0).state.players[1].trap).toBe('R'); // « il y a un piège », sans dire lequel
    expect(viewFor(r.rec, 1).state.players[1].trap).toBe('S');
    const seen = redactRound(r.rounds[0], 0);
    expect(seen.choices[1].trapSym).toBeUndefined();
    expect(seen.choices[1].card).toBe(idx);
    expect(JSON.stringify(seen)).not.toMatch(/"trap":"S"/);
    expect(seen.steps.every(s => s.snap[1].hand.every(c => c === HIDDEN))).toBe(true);
    expect(redactRound(r.rounds[0], 1).choices[1].trapSym).toBe('S');
  });
});

describe('lecture des envois', () => {
  it('parseChoice garde seulement ce qui est valide', () => {
    expect(parseChoice(null)).toBe(null);
    expect(parseChoice('R')).toBe(null);
    expect(parseChoice({ sym: 'X' })).toEqual({ target: { type: 'hero' } });
    const c = parseChoice({ sym: 'S', target: { type: 'unit', uid: 3 }, card: 1, unit: 2, slot: 0, trapSym: 'R', ult: true, evil: 1 });
    expect(c).toEqual({ sym: 'S', target: { type: 'unit', uid: 3 }, card: 1, unit: 2, slot: 0, trapSym: 'R', ult: true } satisfies Choice);
    expect(parseChoice({ sym: 'R', card: 1.5, unit: '2', ult: 1 })).toEqual({ sym: 'R', target: { type: 'hero' } });
  });
  it('parseMulligan : index uniques et valides', () => {
    expect(parseMulligan([0, 0, 2, -1, 'a', 1.2, 4])).toEqual([0, 2, 4]);
    expect(parseMulligan('0')).toEqual([]);
  });
});

describe('cote Glicko-2', () => {
  it('reproduit l\'exemple du document de Glickman', () => {
    const p = rate({ rating: 1500, rd: 200, vol: 0.06 }, [
      { opp: { rating: 1400, rd: 30, vol: 0.06 }, score: 1 },
      { opp: { rating: 1550, rd: 100, vol: 0.06 }, score: 0 },
      { opp: { rating: 1700, rd: 300, vol: 0.06 }, score: 0 },
    ], false);
    expect(p.rating).toBeCloseTo(1464.06, 1);
    expect(p.rd).toBeCloseTo(151.52, 1);
    expect(p.vol).toBeCloseTo(0.05999, 4);
  });

  it('gagner fait monter, perdre fait descendre, battre plus fort rapporte plus', () => {
    const a = { rating: 1500, rd: 80, vol: 0.06 };
    const [w, l] = rateMatch(a, a, 0);
    expect(w.rating).toBeGreaterThan(1500);
    expect(l.rating).toBeLessThan(1500);
    expect(w.rating - 1500).toBeCloseTo(1500 - l.rating, 6);
    const [d] = rateMatch(a, a, 'draw');
    expect(d.rating).toBeCloseTo(1500, 6);
    const vsStrong = rateMatch(a, { ...a, rating: 1700 }, 0)[0].rating - 1500;
    const vsWeak = rateMatch(a, { ...a, rating: 1300 }, 0)[0].rating - 1500;
    expect(vsStrong).toBeGreaterThan(vsWeak);
  });

  it('nouveau joueur : grosses variations (placements), puis la cote se stabilise', () => {
    let p = newGlicko(), first = 0;
    const opp = { rating: GLICKO.start, rd: 60, vol: 0.06 };
    for (let i = 0; i < 40; i++) {
      const next = rate(p, [{ opp, score: i % 2 }]);
      if (i === 0) first = Math.abs(next.rating - p.rating);
      p = next;
    }
    const late = Math.abs(rate(p, [{ opp, score: 1 }]).rating - p.rating);
    expect(first).toBeGreaterThan(100);
    expect(late).toBeLessThan(20);
    expect(late).toBeGreaterThan(5); // l'incertitude ne descend jamais sous GLICKO.minRd
    expect(p.rd).toBeGreaterThanOrEqual(GLICKO.minRd);
  });

  it('l\'incertitude remonte sans jouer, plafonnée', () => {
    const p = { rating: 1500, rd: 60, vol: 0.06 };
    expect(decay(p, 0).rd).toBe(60);
    expect(decay(p, 30).rd).toBeGreaterThan(60);
    expect(decay(p, 100000).rd).toBe(GLICKO.maxRd);
  });

  it('settle met à jour les bilans', () => {
    const row = (): RatingRow => ({ ...newGlicko(), games: 0, wins: 0, losses: 0, draws: 0, lastPlayed: null });
    const [a, b] = settle([row(), row()], 1, T0);
    expect([a.games, a.wins, a.losses, a.draws]).toEqual([1, 0, 1, 0]);
    expect([b.games, b.wins, b.losses, b.draws]).toEqual([1, 1, 0, 0]);
    expect(b.rating).toBeGreaterThan(a.rating);
    expect(a.lastPlayed).toBe(T0);
    const [c, d] = settle([a, b], 'draw', T0 + 86_400_000 * 3);
    expect(c.draws).toBe(1);
    expect(d.draws).toBe(1);
  });
});

describe('la base de données suit les mêmes règles', () => {
  it('mêmes durées que l\'arbitre', () => {
    expect(sql).toContain(`interval '${ONLINE.introMs + ONLINE.mulliganMs} milliseconds'`);
    expect(sql).toContain(`interval '${ONLINE.graceMs} milliseconds'`);
    expect(sql).toContain(`interval '${ONLINE.roundMs} milliseconds'`);
    expect(sql).toContain(`interval '${ONLINE.chooseMs + ONLINE.graceMs} milliseconds'`);
    for (const s of [`interval '${ONLINE.afterMulliganMs} milliseconds'`, `interval '${ONLINE.graceMs} milliseconds'`,
      `interval '${ONLINE.roundMs} milliseconds'`, `interval '${ONLINE.chooseMs + ONLINE.graceMs} milliseconds'`]) {
      expect(sqlTiming).toContain(s);
    }
    expect(sql).toContain(`p_round > ${TIMING.rounds}`);
  });
  it('même cote de départ et mêmes placements', () => {
    expect(sql).toContain(`rating double precision not null default ${GLICKO.start}`);
    expect(sql).toContain(`rd double precision not null default ${GLICKO.startRd}`);
    expect(sql).toContain(`games >= ${RANKED.placements}`);
  });
  it('le fichier de la fonction serveur est à jour (npm run build:server)', () => {
    expect(core).toContain(`afterMulliganMs: ${ONLINE.afterMulliganMs}`);
  });
});
