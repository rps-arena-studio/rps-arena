// Profil du joueur : pseudo, avatar et statistiques, sauvegardés dans le navigateur
// en attendant les comptes en ligne. Logique pure (sans DOM) pour pouvoir la tester.
import type { HeroId, Sym } from '../engine/types';
import type { Difficulty } from '../engine/ai';

export interface ProfileStats {
  games: number; wins: number; losses: number; draws: number; forfeits: number;
  /** Série en cours : > 0 victoires d'affilée, < 0 défaites d'affilée. */
  streak: number; bestStreak: number;
  /** Symboles joués, toutes parties confondues. */
  syms: Record<Sym, number>;
  /** Duels de symboles (manches) gagnés, perdus, à égalité. */
  duels: { won: number; lost: number; tied: number };
  dealt: number;
  /** Victoire la plus rapide, en secondes (0 = aucune). */
  fastestWin: number;
  /** Bilan par héros joué. */
  heroes: Partial<Record<HeroId, { games: number; wins: number }>>;
  /** Victoires contre le bot, par difficulté. */
  vsBot: Partial<Record<Difficulty, number>>;
}

export interface Profile {
  name: string;
  avatar: { hero: HeroId; skin?: string };
  stats: ProfileStats;
}

export const NAME_MAX = 16;

export const emptyStats = (): ProfileStats => ({
  games: 0, wins: 0, losses: 0, draws: 0, forfeits: 0, streak: 0, bestStreak: 0,
  syms: { R: 0, P: 0, S: 0 }, duels: { won: 0, lost: 0, tied: 0 }, dealt: 0, fastestWin: 0, heroes: {}, vsBot: {},
});

export const newProfile = (): Profile => ({ name: '', avatar: { hero: 'colosse' }, stats: emptyStats() });

/** Ce qu'une partie terminée apporte au profil. */
export interface GameRecord {
  outcome: 'win' | 'loss' | 'draw';
  forfeit?: boolean;
  hero: HeroId;
  diff: Difficulty;
  seconds: number;
  syms: Record<Sym, number>;
  duels: { won: number; lost: number; tied: number };
  dealt: number;
}

/** Ajoute une partie aux statistiques (renvoie un nouvel objet). */
export function recordGame(s: ProfileStats, g: GameRecord): ProfileStats {
  const win = g.outcome === 'win', loss = g.outcome === 'loss';
  const streak = win ? Math.max(0, s.streak) + 1 : loss ? Math.min(0, s.streak) - 1 : 0;
  const h = s.heroes[g.hero] ?? { games: 0, wins: 0 };
  return {
    games: s.games + 1,
    wins: s.wins + (win ? 1 : 0),
    losses: s.losses + (loss ? 1 : 0),
    draws: s.draws + (g.outcome === 'draw' ? 1 : 0),
    forfeits: s.forfeits + (g.forfeit ? 1 : 0),
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    syms: { R: s.syms.R + g.syms.R, P: s.syms.P + g.syms.P, S: s.syms.S + g.syms.S },
    duels: { won: s.duels.won + g.duels.won, lost: s.duels.lost + g.duels.lost, tied: s.duels.tied + g.duels.tied },
    dealt: s.dealt + g.dealt,
    fastestWin: win && g.seconds > 0 && (!s.fastestWin || g.seconds < s.fastestWin) ? g.seconds : s.fastestWin,
    heroes: { ...s.heroes, [g.hero]: { games: h.games + 1, wins: h.wins + (win ? 1 : 0) } },
    vsBot: win ? { ...s.vsBot, [g.diff]: (s.vsBot[g.diff] ?? 0) + 1 } : s.vsBot,
  };
}

/** Pourcentage arrondi (0 si rien à diviser). */
export const pctOf = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

/** Héros le plus joué (null si aucune partie). */
export function favoriteHero(s: ProfileStats): HeroId | null {
  let best: HeroId | null = null;
  for (const [id, h] of Object.entries(s.heroes) as [HeroId, { games: number }][]) if (h.games > (best ? s.heroes[best]!.games : 0)) best = id;
  return best;
}

/** Pseudo nettoyé : espaces en trop retirés, longueur bornée. */
export const cleanName = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

const KEY = 'rps-arena:profile';

export function loadProfile(): Profile {
  const p = newProfile();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<Profile> | null;
    if (raw && typeof raw === 'object') {
      if (typeof raw.name === 'string') p.name = cleanName(raw.name);
      if (raw.avatar?.hero) p.avatar = raw.avatar;
      if (raw.stats && Number.isFinite(raw.stats.games)) p.stats = { ...emptyStats(), ...raw.stats };
      return p;
    }
    // Ancien bilan (victoires / défaites seules) : on le reprend.
    const old = JSON.parse(localStorage.getItem('rps-arena:record') || 'null') as { w: number; l: number } | null;
    if (old && Number.isFinite(old.w) && Number.isFinite(old.l)) Object.assign(p.stats, { wins: old.w, losses: old.l, games: old.w + old.l });
  } catch { /* stockage indisponible ou abîmé */ }
  return p;
}

export function saveProfile(p: Profile) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* stockage indisponible */ }
}
