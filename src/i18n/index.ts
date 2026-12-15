// Langues du jeu. Pour en ajouter une : copier en.ts (ex. es.ts), traduire, l'ajouter à DICTS.
// Le typecheck signale toute clé manquante.
import { CARDS, HEROES } from '../engine/data';
import type { HeroId, Sym } from '../engine/types';
import { en } from './en';
import * as fr from './fr';
import type { Dict } from './types';
import type { UiKey } from './fr';

export type Lang = 'fr' | 'en';
const DICTS: Record<Lang, Dict> = { fr, en };
export const LANGS = Object.keys(DICTS) as Lang[];

const KEY = 'rps-arena:lang';
let lang: Lang = (() => {
  try { const v = localStorage.getItem(KEY); return v && v in DICTS ? (v as Lang) : 'fr'; } catch { return 'fr'; }
})();
const listeners: (() => void)[] = [];

export const getLang = () => lang;
export function setLang(l: Lang) {
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* stockage indisponible */ }
  applyDocLang();
  listeners.forEach(f => f());
}
/** Prévenu à chaque changement de langue (pour recalculer des caches). */
export const onLangChange = (f: () => void) => { listeners.push(f); };
function applyDocLang() { if (typeof document !== 'undefined') document.documentElement.lang = lang; }
applyDocLang();

const d = () => DICTS[lang];

/** Texte d'interface, avec paramètres {nom}. */
export function t(key: UiKey, p?: Record<string, string | number>): string {
  const s = d().ui[key] ?? fr.ui[key] ?? key;
  return p ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in p ? String(p[k]) : m)) : s;
}
/** Nom d'une langue dans cette langue (pour le sélecteur). */
export const langName = (l: Lang) => DICTS[l].ui['lang.name'];

export const symName = (s: Sym) => t(`sym.${s}` as UiKey);
export const diffName = (x: string) => t(`diff.${x}` as UiKey);
export const cardName = (id: string) => d().cards[id]?.name ?? CARDS[id]?.name ?? id;
export const cardText = (id: string) => d().cards[id]?.text ?? CARDS[id]?.text ?? '';
export const hero = (id: HeroId) => d().heroes[id];
export const keywords = () => d().keywords;

/** Nom d'un deck sauvegardé : les decks de départ jamais renommés suivent la langue. */
export function deckLabel(deck: { id: string; name: string; hero: HeroId }) {
  if (deck.id === 'start-' + deck.hero) {
    const names = LANGS.map(l => DICTS[l].ui['deck.starter'].replace('{hero}', DICTS[l].heroes[deck.hero].short));
    if (names.includes(deck.name)) return t('deck.starter', { hero: hero(deck.hero).short });
  }
  if (LANGS.some(l => DICTS[l].ui['deck.new'] === deck.name)) return t('deck.new');
  return deck.name;
}

// ---- textes produits par le moteur (en français, il tourne aussi côté serveur) : traduits à l'affichage.
const ENGINE_EXACT: Record<string, UiKey> = {
  'La Sentinelle intercepte !': 'eng.sentinel',
  'Carte absente': 'eng.noCard',
  'Pas assez d’énergie': 'eng.noEnergy',
  'Plateau plein (3 unités)': 'eng.boardFull',
  'Cible une unité adverse': 'eng.needUnit',
  'Cible invalide': 'eng.badTarget',
  'Relique déjà active': 'eng.relicActive',
};
const byCardName = (n: string) => { const c = Object.values(CARDS).find(x => x.name === n); return c ? cardName(c.id) : n; };
const byHeroName = (n: string) => { const h = Object.values(HEROES).find(x => x.name === n); return h ? hero(h.id).name : n; };
const ENGINE_RE: [RegExp, UiKey, (m: RegExpMatchArray) => Record<string, string>][] = [
  [/^Le deck doit contenir (\d+) cartes \((\d+) actuellement\)\.$/, 'eng.deckSize', m => ({ a: m[1], b: m[2] })],
  [/^Carte inconnue : (.+)\.$/, 'eng.unknown', m => ({ a: m[1] })],
  [/^(.+) est réservée à (.+)\.$/, 'eng.reserved', m => ({ a: byCardName(m[1]), b: byHeroName(m[2]) })],
  [/^(.+) : (\d+) exemplaires maximum\.$/, 'eng.maxCopies', m => ({ a: byCardName(m[1]), b: m[2] })],
];
export function fromEngine(s: string): string {
  const k = ENGINE_EXACT[s];
  if (k) return t(k);
  for (const [re, key, args] of ENGINE_RE) { const m = s.match(re); if (m) return t(key, args(m)); }
  return s;
}
