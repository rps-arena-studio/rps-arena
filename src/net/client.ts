import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from './config';

let client: SupabaseClient | null = null;

/** Client Supabase, créé au premier besoin (le jeu contre le bot n'en a jamais besoin). */
export function sb(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'rps-arena:auth' },
  });
  return client;
}

/** Code d'erreur lisible (« busy », « username_taken »…) à partir d'une erreur Supabase ou réseau. */
export function errCode(e: unknown): string {
  const msg = (e as { message?: string; code?: string })?.message ?? String(e);
  const known = ['busy', 'friend_busy', 'not_friends', 'username_taken', 'bad_username', 'user_not_found', 'self', 'too_many',
    'gone', 'expired', 'no_profile', 'not_in_match', 'too_late', 'bad_round', 'bad_deck', 'bad_hero', 'not_authenticated'];
  for (const k of known) if (msg.includes(k)) return k;
  if (/invalid login credentials/i.test(msg)) return 'bad_login';
  if (/already registered|already been registered|user_already_exists/i.test(msg)) return 'email_taken';
  if (/password.*(at least|short|weak)|weak_password/i.test(msg)) return 'weak_password';
  if (/email.*(invalid|not valid)|validate email|email_address_invalid/i.test(msg)) return 'bad_email';
  if (/email not confirmed/i.test(msg)) return 'email_unconfirmed';
  if (/rate limit|too many requests|over_email_send_rate_limit/i.test(msg)) return 'rate_limit';
  if (/fetch|network|Failed to send/i.test(msg)) return 'network';
  return 'unknown';
}
