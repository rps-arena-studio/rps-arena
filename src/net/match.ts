// Une partie en ligne vue du navigateur. Le serveur décide de tout : ici on envoie ses choix,
// on demande le résultat à la fin de chaque chrono et on garde l'horloge alignée sur celle du serveur.
import type { Choice, GameState, HeroId, Side } from '../engine/types';
import type { RatingRow } from '../server/rating';
import { ONLINE, type MatchView, type Mode, type RoundLog } from '../server/match';
import { errCode, sb } from './client';
import type { PublicProfile } from './account';

const wait = (ms: number) => new Promise(r => setTimeout(r, Math.max(0, ms)));

export interface RatingChange { user_id: string; side: Side; before: RatingRow; after: RatingRow }

interface SyncResponse {
  view: MatchView; rounds: RoundLog[]; serverNow: number; mode: Mode; matchId: string;
  ratingChange: RatingChange[] | null; players: (PublicProfile | null)[] | null;
}

/** Ce dont l'écran de combat a besoin pour une partie en ligne (toutes les heures en temps performance.now()). */
export interface OnlineLink {
  readonly me: Side;
  readonly mode: Mode;
  foe(): PublicProfile | null;
  state(): GameState;
  phase(): MatchView['phase'];
  mullEnd(): number;
  /** Début de la manche (choix) ; null tant que le mulligan n'est pas fini. */
  roundStartAt(round: number): number | null;
  submitMulligan(replace: number[]): Promise<void>;
  /** Attend la fin du mulligan (des deux joueurs) ; renvoie mes cartes remplacées. */
  waitRounds(): Promise<number[]>;
  /** Mon choix en cours (envoyé au serveur au fil des changements, le dernier compte). */
  sendChoice(round: number, c: Omit<Choice, 'sym'> & { sym?: Choice['sym'] }): void;
  /** Résultat de la manche (attend la fin du chrono). `log` : null si la manche a été manquée (onglet en veille). */
  resolveRound(round: number): Promise<{ log: RoundLog | null; state: GameState; over: boolean }>;
  forfeit(): Promise<void>;
}

export class NetMatch implements OnlineLink {
  me: Side = 0;
  mode: Mode = 'quick';
  view!: MatchView;
  players: (PublicProfile | null)[] = [null, null];
  ratingChange: RatingChange[] | null = null;
  private offset = 0;
  private bestRtt = Infinity;
  private seen = 0;
  private pending: { round: number; c: unknown } | null = null;
  private sending: Promise<void> | null = null;
  private closed = false;

  constructor(readonly id: string) {}

  /** Premier contact : vue de départ, pseudos, horloge. */
  async open() {
    await this.sync(true);
    this.me = this.view.me;
    return this;
  }

  close() { this.closed = true; }

  heroes(): [HeroId, HeroId] { return [this.view.state.players[0].hero, this.view.state.players[1].hero]; }
  foe() { return this.players[this.me === 0 ? 1 : 0] ?? null; }
  state() { return this.view.state; }
  phase() { return this.view.phase; }
  /** Heure du serveur estimée (ms). */
  serverNow() { return Date.now() + this.offset; }
  /** Heure serveur → horloge locale de l'animation (performance.now). */
  private toPerf(serverMs: number) { return performance.now() + (serverMs - this.serverNow()); }
  mullEnd() { return this.toPerf(this.view.mullEnd); }
  roundStartAt(round: number) {
    return this.view.r1At === null ? null : this.toPerf(this.view.r1At + (round - 1) * ONLINE.roundMs);
  }

  private async sync(full = false): Promise<SyncResponse> {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 5 && !this.closed; attempt++) {
      const t0 = Date.now();
      try {
        const { data, error } = await sb().functions.invoke<SyncResponse>('match', { body: { match: this.id, since: this.seen, full } });
        if (error) throw error;
        if (!data) throw new Error('network');
        const t1 = Date.now();
        // Horloge : on garde la mesure faite avec l'aller-retour le plus court.
        if (t1 - t0 <= this.bestRtt) { this.bestRtt = t1 - t0; this.offset = data.serverNow - (t0 + t1) / 2; }
        this.view = data.view;
        this.mode = data.mode;
        if (data.players) this.players = data.players;
        if (data.ratingChange) this.ratingChange = data.ratingChange;
        return data;
      } catch (e) {
        lastErr = e;
        const status = (e as { context?: { status?: number } })?.context?.status;
        if (status === 404 || status === 401) break;
        await wait(300 * (attempt + 1));
      }
    }
    throw new Error(errCode(lastErr) === 'unknown' ? 'network' : errCode(lastErr));
  }

  async submitMulligan(replace: number[]) {
    const { error } = await sb().rpc('submit_mulligan', { p_match: this.id, p_replace: replace });
    if (error && errCode(error) !== 'too_late') throw new Error(errCode(error));
  }

  async waitRounds(): Promise<number[]> {
    while (!this.closed) {
      await this.sync();
      if (this.view.phase !== 'mulligan') return this.view.replaced;
      // Les deux ont validé ? Le serveur le voit tout de suite. Sinon on attend la fin du chrono.
      const left = this.view.mullEnd + ONLINE.graceMs - this.serverNow();
      await wait(Math.min(500, Math.max(150, left + 60)));
    }
    return [];
  }

  sendChoice(round: number, c: unknown) {
    this.pending = { round, c };
    if (!this.sending) this.sending = this.flush();
  }

  private async flush() {
    while (this.pending && !this.closed) {
      const p = this.pending;
      this.pending = null;
      try {
        const { error } = await sb().rpc('submit_choice', { p_match: this.id, p_round: p.round, p_choice: p.c });
        if (error && !['too_late', 'bad_round'].includes(errCode(error))) {
          if (!this.pending) this.pending = p; // nouvel essai, sauf si un choix plus récent attend déjà
          await wait(250);
        }
      } catch {
        if (!this.pending) this.pending = p;
        await wait(250);
      }
    }
    this.sending = null;
  }

  async resolveRound(round: number) {
    if (this.sending) await Promise.race([this.sending, wait(1500)]);
    const due = (this.view.r1At ?? 0) + (round - 1) * ONLINE.roundMs + ONLINE.chooseMs + ONLINE.graceMs;
    await wait(due - this.serverNow() + 40);
    for (let tries = 0; !this.closed; tries++) {
      const res = await this.sync();
      const over = this.view.phase === 'over';
      if (this.view.round > round || over) {
        const log = res.rounds.find(r => r.round === round) ?? res.rounds.at(-1) ?? null;
        if (res.rounds.length) this.seen = Math.max(this.seen, ...res.rounds.map(r => r.round));
        return { log: log && log.round >= round ? log : null, state: this.view.state, over };
      }
      await wait(tries < 10 ? 250 : 1000);
    }
    return { log: null, state: this.view.state, over: false };
  }

  async forfeit() {
    try {
      await sb().rpc('forfeit_match', { p_match: this.id });
      await this.sync();
    } catch { /* le serveur finira la partie au prochain passage */ }
  }

  /** Fin de partie : attend que le serveur ait tout enregistré (cotes comprises). */
  async final(): Promise<{ view: MatchView; ratingChange: RatingChange[] | null }> {
    for (let i = 0; i < 20 && !this.closed; i++) {
      await this.sync();
      if (this.view.phase === 'over') break;
      await wait(500);
    }
    return { view: this.view, ratingChange: this.ratingChange };
  }
}
