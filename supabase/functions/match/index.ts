// Fonction serveur `match` : arbitre des parties en ligne (Supabase Edge Function, Deno).
//
// Le client l'appelle avec { match, since } :
// - au début de la partie, puis à la fin de chaque chrono (mulligan, manches) ;
// - elle fait avancer la partie jusqu'à maintenant (core.js = src/server, testé avec Vitest),
//   enregistre tout en une transaction (fonction SQL match_save), et renvoie la vue du joueur :
//   jamais la main ni la pioche de l'adversaire, ni la graine.
// Les choix eux-mêmes passent par les fonctions SQL submit_choice / submit_mulligan (rapides, vérifiées).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { advance, createRecord, redactRound, settle, viewFor } from './core.js';

const URL = Deno.env.get('SUPABASE_URL')!;
const SECRET = (() => {
  try { return JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default as string | undefined; } catch { return undefined; }
})() ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const db = createClient(URL, SECRET, { auth: { persistSession: false, autoRefreshToken: false } });

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

class Fail extends Error { constructor(public code: string, public status = 400) { super(code); } }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ms = (iso: string | null) => (iso ? Date.parse(iso) : null);

async function userId(req: Request): Promise<string> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) throw new Fail('not_authenticated', 401);
  const { data, error } = await db.auth.getClaims(token);
  const sub = data?.claims?.sub;
  if (error || typeof sub !== 'string' || data?.claims?.role !== 'authenticated') throw new Fail('not_authenticated', 401);
  return sub;
}

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

async function one(q: PromiseLike<{ data: Row | null; error: unknown }>): Promise<Row | null> {
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

async function sync(uid: string, matchId: string, since: number, full: boolean) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const m = await one(db.from('matches').select('*').eq('id', matchId).maybeSingle());
    if (!m || (m.p0 !== uid && m.p1 !== uid)) throw new Fail('not_found', 404);
    const me = m.p0 === uid ? 0 : 1;
    const st = await one(db.from('match_states').select('*').eq('match_id', matchId).single());
    if (!st) throw new Fail('not_found', 404);
    const fresh = st.record === null;
    const rec = fresh
      ? createRecord({
        heroes: [m.hero0, m.hero1], decks: [st.deck0, st.deck1], seed: Number(st.seed),
        startedAt: ms(m.started_at)!, mullEnd: ms(m.mull_end)!,
      })
      : st.record;
    let out = rec;
    let ratingChange = m.rating_change;

    if (rec.phase !== 'over') {
      const { data: rows, error } = await db.from('match_inputs').select('round, side, payload').eq('match_id', matchId);
      if (error) throw error;
      const inputs = { mulligans: [null, null] as unknown[], choices: {} as Record<number, unknown[]>, forfeit: m.forfeit_side, mullDoneAt: ms(m.mull_done_at) };
      for (const r of rows ?? []) {
        if (r.round === 0) inputs.mulligans[r.side] = r.payload;
        else (inputs.choices[r.round] ??= [null, null])[r.side] = r.payload;
      }
      const now = Date.now();
      const res = advance(rec, inputs, now);
      if (res.changed || fresh) {
        let finish = null;
        if (res.rec.phase === 'over') {
          const w = res.rec.winner;
          ratingChange = await ratingsAfter(m, w, now);
          finish = { outcome: w === 'draw' ? 'draw' : `p${w}`, reason: res.rec.reason, ratings: ratingChange ?? [] };
        }
        const { data: ok, error: e2 } = await db.rpc('match_save', {
          p_match: matchId, p_version: st.version, p_record: res.rec, p_phase: res.rec.phase, p_round: res.rec.state.round,
          p_r1_at: res.rec.r1At === null ? null : new Date(res.rec.r1At).toISOString(),
          p_rounds: res.rounds.map(r => ({ round: r.round, log: r })), p_finish: finish,
        });
        if (e2) throw e2;
        if (!ok) continue; // l'autre joueur a avancé la partie au même moment : on relit.
        out = res.rec;
      }
    }

    // Manches résolues que le joueur n'a pas encore vues (au plus les 3 dernières).
    let rounds: unknown[] = [];
    if (out.state.round > since || out.phase === 'over') {
      const { data, error } = await db.from('match_rounds').select('round, log').eq('match_id', matchId)
        .gt('round', since).order('round', { ascending: false }).limit(3);
      if (error) throw error;
      rounds = (data ?? []).reverse().map(r => redactRound(r.log, me));
    }
    let players = null;
    if (full) {
      const { data, error } = await db.from('profiles').select('id, username, avatar_hero, avatar_skin, frame, title').in('id', [m.p0, m.p1]);
      if (error) throw error;
      players = [m.p0, m.p1].map(id => data?.find(p => p.id === id) ?? null);
    }
    return {
      view: viewFor(out, me), rounds, serverNow: Date.now(), mode: m.mode, matchId,
      ratingChange: out.phase === 'over' ? ratingChange ?? null : null, players,
    };
  }
  throw new Fail('busy', 409);
}

/** Cotes après la partie (classée et rapide) : avant / après pour chaque joueur. */
async function ratingsAfter(m: Row, winner: 0 | 1 | 'draw', now: number) {
  if (m.mode !== 'ranked' && m.mode !== 'quick') return null;
  const { data, error } = await db.from('ratings').select('*').eq('season', m.season).eq('mode', m.mode).in('user_id', [m.p0, m.p1]);
  if (error) throw error;
  const rows = [m.p0, m.p1].map(id => data?.find(r => r.user_id === id));
  if (!rows[0] || !rows[1]) return null;
  const before = rows.map(r => ({
    rating: r!.rating, rd: r!.rd, vol: r!.vol, games: r!.games, wins: r!.wins, losses: r!.losses, draws: r!.draws,
    lastPlayed: ms(r!.last_played_at),
  }));
  const after = settle(before as never, winner, now);
  return [0, 1].map(s => ({ user_id: rows[s]!.user_id, side: s, before: before[s], after: after[s] }));
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const uid = await userId(req);
    const body = await req.json().catch(() => ({}));
    const matchId = String(body?.match ?? '');
    if (!UUID.test(matchId)) throw new Fail('bad_match');
    const since = Number.isInteger(body?.since) ? body.since : 0;
    return json(await sync(uid, matchId, since, body?.full === true));
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
