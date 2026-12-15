// Appels au serveur hors combat : file d'attente, amis, défis, classement.
// Chaque fonction lève une Error dont le message est un code court (voir errCode) que l'interface traduit.
import type { HeroId } from '../engine/types';
import { errCode, sb } from './client';

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  let res;
  try { res = await sb().rpc(fn, args); } catch (e) { throw new Error(errCode(e)); }
  if (res.error) throw new Error(errCode(res.error));
  return res.data as T;
}

export type QueueMode = 'quick' | 'ranked';
export type QueueStatus = { status: 'idle' } | { status: 'waiting'; waited: number } | { status: 'match'; match_id: string };

export const queueJoin = (mode: QueueMode, hero: HeroId, deck: readonly string[]) =>
  rpc<QueueStatus>('queue_join', { p_mode: mode, p_hero: hero, p_deck: [...deck] });
export const queuePoll = () => rpc<QueueStatus>('queue_poll');
export const queueLeave = () => rpc<void>('queue_leave');

export interface Friend {
  user_id: string; username: string; avatar_hero: HeroId; avatar_skin: string | null; frame: string | null; title: string | null;
  relation: 'friend' | 'incoming' | 'outgoing';
  /** Bilan face à face, de mon point de vue. */
  wins: number; losses: number; draws: number;
  rating: number | null; ranked_games: number;
  /** Vu par la base : signe de vie récent, partie en cours (amis confirmés seulement). */
  online: boolean; in_game: boolean;
}
export const friendsList = () => rpc<Friend[]>('friends_list');
/** Renvoie 'sent', 'pending' (déjà demandé), 'accepted' (il m'avait demandé) ou 'already'. */
export const friendRequest = (username: string) => rpc<'sent' | 'pending' | 'accepted' | 'already'>('friend_request', { p_username: username });
export const friendRespond = (userId: string, accept: boolean) => rpc<void>('friend_respond', { p_user: userId, p_accept: accept });
export const friendRemove = (userId: string) => rpc<void>('friend_remove', { p_user: userId });

export interface Challenge {
  id: string; from_user: string; to_user: string; status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  match_id: string | null; created_at: string; expires_at: string;
}
export const challengeSend = (to: string, hero: HeroId, deck: readonly string[]) =>
  rpc<string>('challenge_send', { p_to: to, p_hero: hero, p_deck: [...deck] });
export const challengeRespond = (id: string, accept: boolean, hero?: HeroId, deck?: readonly string[]) =>
  rpc<{ status: string; match_id?: string }>('challenge_respond', { p_id: id, p_accept: accept, p_hero: hero ?? null, p_deck: deck ? [...deck] : null });
export const challengeCancel = (id: string) => rpc<void>('challenge_cancel', { p_id: id });

/** Signe de vie (toutes les 30 s) : c'est ce qui affiche « en ligne » chez mes amis. */
export const heartbeat = () => rpc<void>('heartbeat');

/** État d'un défi (filet de sécurité si l'avis en temps réel n'arrive pas). */
export async function challengeState(id: string): Promise<Challenge | null> {
  const { data, error } = await sb().from('challenges').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(errCode(error));
  return (data as Challenge | null) ?? null;
}

/** Défis reçus encore valables (au cas où l'avis en temps réel serait passé pendant une partie). */
export async function pendingChallenges(me: string): Promise<Challenge[]> {
  const { data, error } = await sb().from('challenges').select('*').eq('to_user', me).eq('status', 'pending')
    .gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false });
  if (error) throw new Error(errCode(error));
  return (data ?? []) as Challenge[];
}

export interface BoardRow {
  place: number; user_id: string; username: string; avatar_hero: HeroId; avatar_skin: string | null; frame: string | null;
  rating: number; games: number; wins: number; losses: number; draws: number;
}
export const leaderboard = (limit = 100) => rpc<BoardRow[]>('leaderboard', { p_limit: limit });

export interface MyRanked {
  season: number; rating: number; rd: number; games: number; wins: number; losses: number; draws: number;
  place: number | null; active_match: string | null;
}
export const myRanked = () => rpc<MyRanked>('my_ranked');
