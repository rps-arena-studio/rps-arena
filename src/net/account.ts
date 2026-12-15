// Compte en ligne : inscription (email + mot de passe + pseudo), connexion, profil public.
import type { Session } from '@supabase/supabase-js';
import type { HeroId } from '../engine/types';
import { errCode, sb } from './client';

export interface PublicProfile {
  id: string; username: string; avatar_hero: HeroId; avatar_skin: string | null; frame: string | null; title: string | null;
}

let session: Session | null = null;
let profile: PublicProfile | null = null;
let ready: Promise<void> | null = null;
const listeners: (() => void)[] = [];
const emit = () => listeners.forEach(f => f());

export const onAccountChange = (f: () => void) => { listeners.push(f); };
export const myId = () => session?.user.id ?? null;
export const myProfile = () => profile;
/** Connecté et pseudo choisi : prêt à jouer en ligne. */
export const isOnline = () => !!session && !!profile;
/** Connecté mais sans pseudo (inscription interrompue). */
export const needsUsername = () => !!session && !profile;
export const myEmail = () => session?.user.email ?? '';

async function loadProfile() {
  profile = null;
  if (!session) return;
  const { data } = await sb().from('profiles').select('id, username, avatar_hero, avatar_skin, frame, title').eq('id', session.user.id).maybeSingle();
  profile = (data as PublicProfile | null) ?? null;
  // Pseudo choisi à l'inscription mais profil pas encore créé (ex. confirmation par email) : on le crée maintenant.
  const wanted = session.user.user_metadata?.username;
  if (!profile && typeof wanted === 'string') {
    try { await createProfile(wanted); } catch { /* pseudo pris entre-temps : on le redemandera */ }
  }
}

/** Reprend la session enregistrée dans le navigateur (une seule fois). */
export function initAccount(): Promise<void> {
  ready ??= (async () => {
    try {
      const { data } = await sb().auth.getSession();
      session = data.session;
      await loadProfile();
    } catch { session = null; profile = null; }
    sb().auth.onAuthStateChange((ev, s) => {
      const changed = (s?.user.id ?? null) !== (session?.user.id ?? null);
      session = s;
      if (ev === 'SIGNED_OUT' || changed) void loadProfile().then(emit);
    });
    emit();
  })();
  return ready;
}

export type AuthResult = { ok: true } | { ok: false; code: string };

export async function signUp(email: string, password: string, username: string): Promise<AuthResult | { ok: true; confirm: true }> {
  try {
    const { data, error } = await sb().auth.signUp({ email: email.trim(), password, options: { data: { username: username.trim() } } });
    if (error) return { ok: false, code: errCode(error) };
    // Supabase renvoie un faux utilisateur sans identités quand l'email existe déjà.
    if (data.user && data.user.identities && data.user.identities.length === 0) return { ok: false, code: 'email_taken' };
    if (!data.session) return { ok: true, confirm: true };
    session = data.session;
    await createProfile(username);
    emit();
    return { ok: true };
  } catch (e) { return { ok: false, code: errCode(e) }; }
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  try {
    const { data, error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, code: errCode(error) };
    session = data.session;
    await loadProfile();
    emit();
    return { ok: true };
  } catch (e) { return { ok: false, code: errCode(e) }; }
}

export async function signOut() {
  try { await sb().auth.signOut(); } catch { /* hors ligne : on oublie quand même la session locale */ }
  session = null;
  profile = null;
  emit();
}

/** Choisit le pseudo (une seule fois par compte). Lève une erreur avec le code (« username_taken »…). */
export async function createProfile(username: string) {
  const { data, error } = await sb().rpc('create_profile', { p_username: username.trim() });
  if (error) throw new Error(errCode(error));
  profile = data as PublicProfile;
  emit();
}

/** Envoie l'avatar, le contour et le titre choisis dans le profil local (purement visuel). */
export async function pushCosmetics(c: { hero: HeroId; skin?: string; frame: string; title: string }) {
  if (!isOnline()) return;
  const same = profile && profile.avatar_hero === c.hero && (profile.avatar_skin ?? '') === (c.skin ?? '')
    && (profile.frame ?? '') === c.frame && (profile.title ?? '') === c.title;
  if (same) return;
  const { error } = await sb().rpc('update_profile', { p_hero: c.hero, p_skin: c.skin ?? '', p_frame: c.frame, p_title: c.title });
  if (!error && profile) Object.assign(profile, { avatar_hero: c.hero, avatar_skin: c.skin || null, frame: c.frame || null, title: c.title || null });
}
