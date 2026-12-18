// Format d'affichage du combat, choisi dans les paramètres :
// « arcade » = le plateau classique, « arena » = les deux héros en pied face à face.
export type ViewMode = 'arcade' | 'arena';
const KEY = 'rps-arena:view';

export function getView(): ViewMode {
  try { return localStorage.getItem(KEY) === 'arcade' ? 'arcade' : 'arena'; } catch { return 'arena'; }
}

export function setView(v: ViewMode) {
  try { localStorage.setItem(KEY, v); } catch { /* stockage indisponible */ }
}
