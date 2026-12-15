// Temps réel : défis reçus, réponses à mes défis, demandes d'amis, et qui est en ligne.
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Challenge } from './api';
import { sb } from './client';

export type Presence = 'menu' | 'game';

export interface SocialHandlers {
  /** Un ami me défie. */
  onChallenge(c: Challenge): void;
  /** Un défi (envoyé ou reçu) a changé : accepté, refusé, annulé… */
  onChallengeUpdate(c: Challenge): void;
  /** Demande d'ami reçue, acceptée ou retirée. */
  onFriendsChange(): void;
  /** Quelqu'un s'est connecté ou déconnecté. */
  onPresence(): void;
}

let mine: RealtimeChannel | null = null;
let lobby: RealtimeChannel | null = null;
let who = new Map<string, Presence>();
let status: Presence = 'menu';
let joinedAs = '';

export function startSocial(me: string, h: SocialHandlers) {
  if (joinedAs === me) return;
  stopSocial();
  joinedAs = me;
  const ch = (table: string, event: 'INSERT' | 'UPDATE' | '*', filter: string, f: (row: Challenge) => void) =>
    ({ table, event, filter, f });
  const subs = [
    ch('challenges', 'INSERT', `to_user=eq.${me}`, c => h.onChallenge(c)),
    ch('challenges', 'UPDATE', `to_user=eq.${me}`, c => h.onChallengeUpdate(c)),
    ch('challenges', 'UPDATE', `from_user=eq.${me}`, c => h.onChallengeUpdate(c)),
    ch('friendships', '*', `addressee=eq.${me}`, () => h.onFriendsChange()),
    ch('friendships', '*', `requester=eq.${me}`, () => h.onFriendsChange()),
  ];
  let c = sb().channel(`me:${me}`);
  for (const s of subs) {
    c = c.on('postgres_changes' as never, { event: s.event, schema: 'public', table: s.table, filter: s.filter } as never,
      ((p: { new: Challenge }) => s.f(p.new)) as never);
  }
  mine = c.subscribe();

  lobby = sb().channel('lobby', { config: { presence: { key: me } } });
  lobby.on('presence', { event: 'sync' }, () => {
    const state = lobby!.presenceState<{ s: Presence }>();
    who = new Map(Object.entries(state).map(([id, metas]) => [id, metas.some(m => m.s === 'game') ? 'game' : 'menu']));
    h.onPresence();
  }).subscribe(async st => { if (st === 'SUBSCRIBED') await lobby!.track({ s: status }); });
}

export function stopSocial() {
  joinedAs = '';
  who = new Map();
  if (mine) void sb().removeChannel(mine);
  if (lobby) void sb().removeChannel(lobby);
  mine = lobby = null;
}

/** Mon statut visible par mes amis (au menu ou en partie). */
export function setPresence(s: Presence) {
  if (s === status) return;
  status = s;
  void lobby?.track({ s });
}

/** null = hors ligne. */
export const presenceOf = (id: string): Presence | null => who.get(id) ?? null;
