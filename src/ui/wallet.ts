// Monnaie du jeu (billets verts), sauvegardée dans le navigateur en attendant les comptes en ligne.
// Côté serveur, cette même logique décidera des gains : le client ne fera qu'afficher.

export const CASH = { perWin: 25, dailyCap: 100 } as const;

export interface Wallet {
  /** Solde actuel. */
  cash: number;
  /** Jour des gains comptés dans `today` (AAAA-MM-JJ, heure locale). */
  day: string;
  /** Gagné ce jour-là (plafonné à CASH.dailyCap). */
  today: number;
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Ce qu'il reste à gagner aujourd'hui. */
export const leftToday = (w: Wallet, day = dayKey()) => (w.day === day ? Math.max(0, CASH.dailyCap - w.today) : CASH.dailyCap);

/** Une victoire : +25, sans dépasser 100 par jour. Renvoie le nouveau portefeuille et le gain réel. */
export function rewardWin(w: Wallet, day = dayKey()): { wallet: Wallet; gained: number } {
  const gained = Math.min(CASH.perWin, leftToday(w, day));
  const today = (w.day === day ? w.today : 0) + gained;
  return { wallet: { cash: w.cash + gained, day, today }, gained };
}

const KEY = 'rps-arena:wallet';

export function loadWallet(): Wallet {
  try {
    const w = JSON.parse(localStorage.getItem(KEY) || 'null') as Wallet | null;
    if (w && Number.isFinite(w.cash) && Number.isFinite(w.today) && typeof w.day === 'string') return w;
  } catch { /* stockage indisponible ou abîmé */ }
  return { cash: 0, day: '', today: 0 };
}

export function saveWallet(w: Wallet) {
  try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* stockage indisponible */ }
}

/** Dépense : null si le solde ne suffit pas. */
export function spend(w: Wallet, n: number): Wallet | null {
  return n >= 0 && w.cash >= n ? { ...w, cash: w.cash - n } : null;
}

/** Billets rendus (doublons d'un paquet) : ne comptent pas dans le plafond du jour. */
export const credit = (w: Wallet, n: number): Wallet => ({ ...w, cash: w.cash + Math.max(0, n) });
