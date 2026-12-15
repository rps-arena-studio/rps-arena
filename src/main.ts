import './style.css';
import type { Difficulty } from './engine/ai';
import { deckProblems } from './engine/engine';
import { CARDS, HEROES } from './engine/data';
import { RULES, type CardKind, type HeroId, type Sym } from './engine/types';
import { canAdd, copies, HERO_IDS, isValid, loadDecks, newDeckId, poolFor, saveDecks, type SavedDeck } from './ui/decks';
import { isMuted, setMuted, setSfxVolume, sfx } from './ui/audio';
import { setMusicMuted, setMusicVolume, setTrack } from './ui/music';
import { startBackground } from './ui/background';
import { cardHTML, cardKeywords, GameView, type MatchResult } from './ui/game';
import { cardName, deckLabel, diffName, fromEngine, getLang, hero as heroTxt, keywords, langName, LANGS, setLang, symName, t, type Lang } from './i18n';
import { TUTORIAL } from './ui/tutorial';
import type { UiKey } from './i18n/fr';
import { FINISHES, SKINS, heroPic, type SkinId } from './ui/cosmetics';
import { cleanName, favoriteHero, FRAMES, isUnlocked, loadProfile, NAME_MAX, newlyUnlocked, pctOf, recordGame, saveProfile, shownFrame, shownTitle, TITLES, type Goal } from './ui/profile';
import { CASH, dayKey, leftToday, loadWallet, rewardWin, saveWallet } from './ui/wallet';
import { RANK_IDS, RANKED, RANK_MIN, rankOf, type RankId } from './engine/ranks';
import { CARD_ICON, HERO_ICON, ICON_CASH, RANK_ICON, ICON_SOUND_OFF, ICON_SOUND_ON, SYM_ICON } from './ui/icons';

// Symboles qui flottent librement derrière l'écran d'accueil : chaque particule a sa propre
// trajectoire en boucle (dérive + rotation), calculée une fois avec une graine fixe.
{
  const box = document.getElementById('sympat')!;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const syms: Sym[] = ['R', 'P', 'S'];
  for (let i = 0; i < 46; i++) {
    const el = document.createElement('i');
    el.innerHTML = SYM_ICON[syms[i % 3]];
    const v = (n: number) => `${((rnd() - .5) * n).toFixed(0)}px`;
    el.style.cssText = `left:${(rnd() * 100).toFixed(1)}%;top:${(rnd() * 100).toFixed(1)}%;--s:${(32 + rnd() * 40).toFixed(0)}px;`
      + `--x1:${v(260)};--y1:${v(260)};--x2:${v(260)};--y2:${v(260)};--x3:${v(260)};--y3:${v(260)};`
      + `--r:${rnd() < .5 ? '-' : ''}${(180 + rnd() * 540).toFixed(0)}deg;animation-duration:${(14 + rnd() * 16).toFixed(1)}s;animation-delay:-${(rnd() * 30).toFixed(1)}s`;
    box.appendChild(el);
  }
}

const stage = document.getElementById('stage')!;
const overlay = document.getElementById('overlay')!;
const bg = startBackground(document.getElementById('bg') as HTMLCanvasElement);

// La scène fait 1280x720 et s'adapte à la fenêtre (comme un jeu arcade, et prête pour Electron/Tauri).
function fit() {
  const k = Math.min(innerWidth / 1280, innerHeight / 720);
  document.documentElement.style.setProperty('--k', String(k));
}
addEventListener('resize', fit);
fit();

const store = {
  get(k: string) { try { return localStorage.getItem('rps-arena:' + k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem('rps-arena:' + k, v); } catch { /* stockage indisponible */ } },
};

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KINDS: CardKind[] = ['unit', 'spell', 'trap', 'relic'];
const DIFFS: Difficulty[] = ['facile', 'normal', 'difficile'];

type Screen = 'title' | 'menu' | 'play' | 'collection' | 'builder' | 'shop' | 'ranked' | 'profile' | 'settings' | 'game' | 'end';
let screen: Screen = 'title';
let diff: Difficulty = (store.get('diff') as Difficulty) || 'normal';
let decks = loadDecks();
let deckId = store.get('deck') || decks[0].id;
let view: GameView | null = null;
/** La partie en cours est le tutoriel. */
let tutoMode = false;
/** Filtres de la collection. */
let colKind: CardKind | 'all' = 'all';
let colHero: HeroId | 'all' = 'all';
/** Brouillon en cours dans l'atelier (copie : rien n'est sauvegardé avant « Enregistrer »). */
let draft: SavedDeck | null = null;
let draftFrom: Screen = 'collection';
let wallet = loadWallet();
let profile = loadProfile();

// ---- son : réglages sauvegardés localement (volumes en pourcentage)
const pct = (k: string, def: number) => { const n = Number(store.get(k)); return store.get(k) !== null && Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : def; };
let sfxPct = pct('vol-sfx', 80);
let musicPct = pct('vol-music', 60);
setSfxVolume(sfxPct / 100);
setMusicVolume(musicPct / 100);
function applyMute(m: boolean) { setMuted(m); setMusicMuted(m); store.set('muted', m ? '1' : '0'); }
applyMute(store.get('muted') === '1');

const currentDeck = () => decks.find(d => d.id === deckId && isValid(d)) ?? decks.find(isValid) ?? null;

function show(s: Screen, html: string) {
  screen = s;
  document.body.dataset.screen = s;
  setTrack('menu');
  overlay.hidden = false;
  overlay.innerHTML = html;
}

function clearGame() {
  view?.destroy();
  view = null;
  tutoMode = false;
  stage.innerHTML = '';
  stage.classList.remove('deciding');
}

const back = (to = 'menu') => `<button class="btn ghost backbtn" data-go="${to}">${t('back')}</button>`;
/** Solde de billets, affiché dans le menu et la boutique. */
const cashBadge = () => `<div class="cash-badge" title="${t('cash.today', { n: CASH.dailyCap - leftToday(wallet), max: CASH.dailyCap })}">${ICON_CASH}<b>${wallet.cash}</b></div>`;
/** Photo de profil avec son contour. */
const avatar = (cls = '') => `<i class="dt-pic av ${cls} fr-${shownFrame(profile) || 'none'}">${heroPic(profile.avatar.hero, profile.avatar.skin)}</i>`;
const myName = () => profile.name || t('pf.defaultName');
const myTitle = () => { const id = shownTitle(profile); return id ? t(`ti.${id}` as UiKey) : ''; };
const soon = () => `<span class="soon">${t('soon')}</span>`;
const logo = () => `<span class="l-R">${symName('R')}</span><span class="l-P">${symName('P')}</span><span class="l-S">${symName('S')}</span>`;

// ------------------------------------------------------------ écran titre

function title() {
  clearGame();
  show('title', `<div class="title-screen">
    <h1 class="logo big">${logo()}</h1>
    <div class="arena">ARENA</div>
    <p class="press">${t('title.press')}</p>
    <p class="ver">${t('title.version')}</p>
  </div>`);
}

// ------------------------------------------------------------ menu principal

function menu() {
  clearGame();
  show('menu', `${cashBadge()}<div class="mainmenu">
    <h1 class="logo">${logo()}<small>ARENA</small></h1>
    <div class="blades">
      <button class="blade sym-R main" data-go="play"><i>${SYM_ICON.R}</i><b>${t('menu.play')}</b><span>${t('menu.play.sub')}</span></button>
      <button class="blade sym-P" data-go="collection"><i>${SYM_ICON.P}</i><b>${t('menu.collection')}</b><span>${t('menu.collection.sub')}</span></button>
      <button class="blade sym-S" data-go="shop"><i>${SYM_ICON.S}</i><b>${t('menu.shop')}</b><span>${t('menu.shop.sub')}</span></button>
    </div>
    <div class="menu-foot">
    <button class="pf-chip" data-go="profile" title="${t('pf.open')}">${avatar()}
      <span><b>${esc(myName())}</b>${myTitle() ? `<em>${myTitle()}</em>` : ''}<small>${t('pf.chip', { w: profile.stats.wins, l: profile.stats.losses })}</small></span></button>
    <div class="row">
      <button class="btn play" data-go="tuto">${t('menu.tuto')}</button>
      <button class="btn ghost" data-go="ranked">${t('menu.ranks')}</button>
      <button class="btn ghost" data-go="settings">${t('menu.settings')}</button>
      <button class="btn ghost iconbtn" id="mute" title="${t(isMuted() ? 'sound.on' : 'sound.off')}" aria-label="${t(isMuted() ? 'sound.on' : 'sound.off')}">${isMuted() ? ICON_SOUND_OFF : ICON_SOUND_ON}</button>
      <button class="btn ghost" data-go="title">${t('menu.title')}</button>
    </div></div>
  </div>`);
}

// ------------------------------------------------------------ jouer : deck puis mode

function symPips(cards: readonly string[]) {
  const n = { R: 0, P: 0, S: 0 } as Record<Sym, number>;
  for (const id of cards) { const s = CARDS[id]?.unit?.sym; if (s) n[s]++; }
  return (['R', 'P', 'S'] as Sym[]).map(k => `<span class="pip sym-${k}">${SYM_ICON[k]}<b>${n[k]}</b></span>`).join('');
}

function deckTile(d: SavedDeck, picked: boolean, attr: string) {
  const ok = isValid(d);
  return `<button class="decktile sym-${HEROES[d.hero].sym} ${picked ? 'picked' : ''} ${ok ? '' : 'invalid'}" ${attr}>
    <div class="dt-pic">${heroPic(d.hero, d.skin)}</div>
    <div class="dt-info"><b>${esc(deckLabel(d))}</b><span>${heroTxt(d.hero).name} · ${d.cards.length}/${RULES.deckSize}${ok ? '' : t('play.incomplete')}</span>
    <div class="pips">${symPips(d.cards)}</div></div></button>`;
}

function play() {
  const cur = currentDeck();
  show('play', `<div class="screen play-screen">
    <header>${back()}<h2>${t('play.title')}</h2></header>
    <div class="cols">
      <section class="pickdeck">
        <h3>${t('play.deck')}</h3>
        <div class="decklist">${decks.map(d => deckTile(d, d.id === cur?.id, isValid(d) ? `data-pick="${d.id}"` : `data-edit="${d.id}" title="${t('play.finishDeck')}"`)).join('')}</div>
        <button class="btn ghost" data-go="collection">${t('play.manage')}</button>
      </section>
      <section class="modes">
        <h3>${t('play.mode')}</h3>
        <div class="mode on sym-P">
          <div class="m-head"><b>${t('play.ai')}</b><span>${t('play.ai.sub')}</span></div>
          <div class="diff">${DIFFS.map(x => `<button data-diff="${x}" class="${x === diff ? 'on' : ''}">${diffName(x)}</button>`).join('')}</div>
          <button class="btn play" id="launch" ${cur ? '' : 'disabled'}>${t('play.launch')}</button>
        </div>
        <div class="mode off"><div class="m-head"><b>${t('play.quick')}</b><span>${t('play.quick.sub')}</span></div>${soon()}</div>
        <div class="mode off ranked-mode"><div class="m-head"><b>${t('play.ranked')}</b><span>${t('play.ranked.sub')}</span></div>${soon()}
          <button class="btn ghost" data-go="ranked-ladder">${t('play.ranked.see')}</button></div>
      </section>
    </div>
  </div>`);
}

function launch() {
  const d = currentDeck();
  if (!d) return;
  clearGame();
  screen = 'game';
  document.body.dataset.screen = 'game';
  setTrack('combat');
  overlay.hidden = true;
  overlay.innerHTML = '';
  const others = HERO_IDS.filter(h => h !== d.hero);
  const foe = Math.random() < 0.25 ? d.hero : others[Math.floor(Math.random() * others.length)];
  view = new GameView(stage, d.hero, foe, diff, h => bg.setHeat(h), end, d.cards, undefined, heroPic(d.hero, d.skin),
    { pic: heroPic(profile.avatar.hero, profile.avatar.skin), name: myName(), title: myTitle(), frame: shownFrame(profile) || 'none' });
  void view.start();
}

/** Tutoriel : combat scripté, guidé étape par étape. Ne compte pas dans le bilan. */
function launchTuto() {
  clearGame();
  tutoMode = true;
  screen = 'game';
  document.body.dataset.screen = 'game';
  setTrack('combat');
  overlay.hidden = true;
  overlay.innerHTML = '';
  view = new GameView(stage, TUTORIAL.hero, TUTORIAL.foe, 'facile', h => bg.setHeat(h), tutoEnd, undefined, TUTORIAL);
  void view.start();
}

function tutoEnd(r: MatchResult) {
  if (r.forfeit) { menu(); return; }
  sfx.win();
  screen = 'end';
  overlay.hidden = false;
  overlay.innerHTML = `<div class="panel end won">
    <h2>${t('tutoEnd.title')}</h2>
    <p>${t('tutoEnd.text')}</p>
    <div class="row"><button class="btn play" data-go="play">${t('tutoEnd.play')}</button><button class="btn ghost" data-menu>${t('menu')}</button></div>
  </div>`;
}

// ------------------------------------------------------------ classé : classement et rangs

const rankName = (id: RankId, div = 0) => t(`rank.${id}`) + (div ? ' ' + ['', 'I', 'II', 'III'][div] : '');

/** Classement d'exemple (pas encore de jeu en ligne) : quelques places choisies pour montrer tous les rangs. */
const MOCK_BOARD: [number, string, HeroId, number, number, number][] = [
  [1, 'Ciselune', 'assassin', 2164, 212, 98], [2, 'Granit_88', 'colosse', 2121, 187, 91], [3, 'Sève', 'druide', 2087, 240, 131],
  [51, 'LameVive', 'assassin', 1868, 160, 104], [140, 'Feuillemorte', 'druide', 1742, 133, 96], [420, 'Kaillou', 'colosse', 1611, 98, 77],
  [1200, 'Tranchant', 'assassin', 1522, 74, 61], [2600, 'Mousse', 'druide', 1331, 52, 49], [4100, 'Pierrot', 'colosse', 1141, 31, 34],
  [6000, 'Galet', 'colosse', 1062, 18, 25],
];

function ranked(tab: 'board' | 'ladder' = 'board') {
  const body = tab === 'board'
    ? `<div class="rk-board">
        <div class="rk-me"><div class="rk-q">?</div><div><b>${t('rk.you')} · ${t('rk.unranked')}</b>
          <span>${t('rk.placements', { n: 0, max: RANKED.placements })}</span></div><span class="soon">${t('soon')}</span></div>
        <table class="rk-table"><thead><tr><th>${t('rk.place')}</th><th>${t('rk.player')}</th><th>${t('rk.rank')}</th><th>${t('rk.rating')}</th><th>${t('rk.wl')}</th></tr></thead>
        <tbody>${MOCK_BOARD.map(([place, name, h, rating, w, l], i) => {
          const r = rankOf(rating, place);
          const gap = i > 0 && place - MOCK_BOARD[i - 1][0] > 1 ? '<tr class="gap"><td colspan="5">⋯</td></tr>' : '';
          return `${gap}<tr class="rank-${r.id}"><td>${place}</td><td class="who">${HERO_ICON[h]}${esc(name)}</td>
            <td class="rk-cell">${RANK_ICON[r.id]}${rankName(r.id, r.division)}</td><td>${rating}</td><td>${w} / ${l}</td></tr>`;
        }).join('')}</tbody></table>
        <p class="hint">${t('rk.mock')}</p></div>`
    : `<div class="rk-ladder">
        <div class="stairs">${RANK_IDS.map((id, i) => `<div class="step rank-${id}" style="--i:${i}">
          ${RANK_ICON[id]}<b>${rankName(id)}</b><span>${id === 'gladiator' ? t('rk.top', { n: RANKED.gladiatorSpots }) : t('rk.from', { n: RANK_MIN[id] })}</span><i></i></div>`).join('')}</div>
        <div class="rk-arrow"><span>${t('rk.low')}</span><i></i><span>${t('rk.high')}</span></div>
        <div class="rk-rules"><h3>${t('rk.how')}</h3><ul>
          <li>${t('rk.r1', { n: RANKED.placements })}</li><li>${t('rk.r2')}</li><li>${t('rk.r3')}</li>
          <li>${t('rk.r4')}</li><li>${t('rk.r5', { n: RANKED.gladiatorSpots })}</li><li>${t('rk.r6')}</li></ul>
          <p class="rk-skill">${t('rk.skill')}</p></div></div>`;
  show('ranked', `<div class="screen ranked-screen">
    <header>${back()}<h2>${t('rk.title')}</h2><span class="rk-season">${t('rk.season')}</span>
      <nav class="tabs"><button class="${tab === 'board' ? 'on' : ''}" data-rtab="board">${t('rk.board')}</button><button class="${tab === 'ladder' ? 'on' : ''}" data-rtab="ladder">${t('rk.ladder')}</button></nav>
    </header>${body}</div>`);
}

// ------------------------------------------------------------ collection

function collection(tab: 'cards' | 'decks' = 'cards') {
  const cards = Object.values(CARDS)
    .filter(c => (colKind === 'all' || c.kind === colKind) && (colHero === 'all' || !c.hero || c.hero === colHero))
    .sort((a, b) => a.cost - b.cost || cardName(a.id).localeCompare(cardName(b.id)));
  const chip = (attr: string, on: boolean, label: string) => `<button class="fchip ${on ? 'on' : ''}" ${attr}>${label}</button>`;
  const body = tab === 'cards'
    ? `<div class="filters">
        ${chip('data-kind="all"', colKind === 'all', t('col.all'))}${KINDS.map(k => chip(`data-kind="${k}"`, colKind === k, t(`kinds.${k}`))).join('')}
        <i class="sep"></i>
        ${chip('data-chero="all"', colHero === 'all', t('col.allHeroes'))}${HERO_IDS.map(h => chip(`data-chero="${h}"`, colHero === h, heroTxt(h).name)).join('')}
      </div>
      <div class="colgrid">${cards.map(c => cardHTML(c.id, c.hero ? 'hero-card' : '', `data-zoom="${c.id}"`)).join('') || `<p class="hint">${t('col.none')}</p>`}</div>
      <p class="hint">${t('col.count', { n: Object.keys(CARDS).length })}</p>`
    : `<div class="decklist wide">${decks.map(d => deckTile(d, false, `data-edit="${d.id}"`)).join('')}
        <button class="decktile newdeck" data-newdeck><div class="dt-pic">+</div><div class="dt-info"><b>${t('col.newDeck')}</b><span>${t('col.newDeck.sub')}</span></div></button></div>`;
  show('collection', `<div class="screen collection-screen">
    <header>${back()}<h2>${t('col.title')}</h2>
      <nav class="tabs"><button class="${tab === 'cards' ? 'on' : ''}" data-tab="cards">${t('col.cards')}</button><button class="${tab === 'decks' ? 'on' : ''}" data-tab="decks">${t('col.decks')}</button></nav>
    </header>${body}</div>`);
}

function heroPick() {
  show('collection', `<div class="panel heropick"><h2>${t('col.whichHero')}</h2>
    <div class="hgrid">${HERO_IDS.map(id => {
      const h = HEROES[id], ht = heroTxt(id);
      return `<button class="hslot sym-${h.sym}" data-newhero="${id}">
        <div class="hportrait">${HERO_ICON[id]}</div>
        <b class="hname">${ht.name}</b><span class="haff">${SYM_ICON[h.sym]} ${symName(h.sym)} · ${t('hp', { hp: h.hp })}</span>
        <div class="hbubble"><b>${ht.name}</b><p>${ht.passive}</p><p class="hult"><b>${ht.ultName}</b>${t('colon')}${ht.ultText}</p></div></button>`;
    }).join('')}${Array.from({ length: 10 - HERO_IDS.length }, () => `<div class="hslot locked" aria-disabled="true" title="${t('col.lockedHero')}">
        <div class="hportrait">${LOCKED_HERO}</div><b class="hname">???</b><span class="haff">${t('col.lockedHero')}</span></div>`).join('')}</div>
    <button class="btn ghost" data-tab="decks">${t('cancel')}</button></div>`);
}

// Silhouette d'un héros encore à débloquer (ombre + point d'interrogation).
const LOCKED_HERO = `<svg viewBox="0 0 64 64" class="ico"><path fill="#0c0818" d="M32 8a12 12 0 1 1 0 24a12 12 0 1 1 0-24zM10 60c0-14 10-24 22-24s22 10 22 24z"/><text x="32" y="28" text-anchor="middle" font-size="16" font-weight="900" fill="#5a4c8a">?</text></svg>`;

// ------------------------------------------------------------ atelier (deck builder)

function openBuilder(d: SavedDeck, from: Screen) {
  draft = { ...d, cards: [...d.cards] };
  draftFrom = from;
  builder();
}

function builder() {
  const d = draft!;
  const h = HEROES[d.hero];
  const pool = poolFor(d.hero);
  const problems = deckProblems(d.hero, d.cards);
  const unique = [...new Set(d.cards)].sort((a, b) => CARDS[a].cost - CARDS[b].cost || cardName(a).localeCompare(cardName(b)));
  const curve = [1, 2, 3, 4, 5].map(c => d.cards.filter(id => Math.min(5, CARDS[id].cost) === c).length);
  const maxC = Math.max(4, ...curve);
  const slots = Array.from({ length: RULES.deckSize }, (_, i) => `<i class="${i < d.cards.length ? 'full' : ''}"></i>`).join('');
  const exists = decks.some(x => x.id === d.id);
  show('builder', `<div class="screen builder sym-${h.sym}">
    <header>${back('builder-back')}<h2>${t('b.title')}</h2><span class="b-herolabel">${SYM_ICON[h.sym]}${heroTxt(d.hero).name}</span></header>
    <div class="b-cols">
      <section class="b-pool">
        <p class="hint">${t('b.hint', { n: RULES.maxCopies })}</p>
        <div class="poolgrid">${pool.map(c => {
          const n = copies(d.cards, c.id);
          return `<div class="poolcard ${n ? 'has' : ''} ${canAdd(d, c.id) ? '' : 'maxed'}" data-add="${c.id}" draggable="${canAdd(d, c.id)}">
            ${cardHTML(c.id, c.hero ? 'hero-card' : '')}<span class="ncopies">${n}/${RULES.maxCopies}</span></div>`;
        }).join('')}</div>
      </section>
      <aside class="b-deck" data-drop><div class="b-preview" hidden></div>
        <div class="b-hero"><div class="dt-pic">${heroPic(d.hero, d.skin)}</div>
          <input id="deckname" maxlength="24" value="${esc(deckLabel(d))}" aria-label="${t('b.name')}" /></div>
        ${(() => {
          const opts: { id: string; name: string }[] = [{ id: '', name: t('b.skin.base') }, ...SKINS.filter(k => k.hero === d.hero).map(k => ({ id: k.id, name: t(`skin.${k.id}`) }))];
          const cur = opts.find(k => k.id === (d.skin ?? '')) ?? opts[0];
          return `<div class="b-skins"><small>${t('b.skin')}${t('colon')}<b>${cur.name}</b></small><div class="b-skinrow">${opts.map(k =>
            `<button class="${k === cur ? 'on' : ''}" data-skin="${k.id}" title="${k.name}" aria-label="${k.name}"><i>${heroPic(d.hero, k.id)}</i></button>`).join('')}</div></div>`;
        })()}
        <div class="slots" title="${t('b.slots', { n: d.cards.length, max: RULES.deckSize })}">${slots}<b>${d.cards.length}/${RULES.deckSize}</b></div>
        <ul class="b-list">${unique.map(id => {
          const c = CARDS[id];
          return `<li class="k-${c.kind} ${c.unit?.sym ? 'sym-' + c.unit.sym : ''}" data-remove="${id}" draggable="true">
            <span class="lc">${c.cost}</span><span class="li">${CARD_ICON[id] ?? ''}</span><span class="ln">${esc(cardName(id))}</span><span class="lx">×${copies(d.cards, id)}</span></li>`;
        }).join('') || `<li class="empty">${t('b.empty')}</li>`}</ul>
        <div class="b-stats">
          <div class="curve"><small>${t('b.energy')}</small>${curve.map((n, i) => `<div><i style="height:${(n / maxC) * 100}%"></i><b>${n}</b><span>${i + 1}${i === 4 ? '+' : ''}</span></div>`).join('')}</div>
          <div class="reveal"><small>${t('b.perSym')}</small><div class="pips">${symPips(d.cards)}</div>
            <p>${t('b.public')}</p></div>
        </div>
        <p class="problems ${problems.length ? 'bad' : ''}">${problems.length ? esc(fromEngine(problems[0])) : t('b.ready')}</p>
        <div class="row tight">
          <button class="btn play" id="savedeck" ${problems.length ? 'disabled' : ''}>${t('b.save')}</button>
          ${exists && decks.length > 1 ? `<button class="btn ghost danger" id="deldeck">${t('b.delete')}</button>` : ''}
        </div>
      </aside>
    </div></div>`);
}

function saveDraft() {
  if (!draft || deckProblems(draft.hero, draft.cards).length) return;
  draft.name = draft.name.trim() || t('deck.default', { hero: heroTxt(draft.hero).short });
  const i = decks.findIndex(x => x.id === draft!.id);
  if (i >= 0) decks[i] = draft; else decks.push(draft);
  saveDecks(decks);
  deckId = draft.id;
  store.set('deck', deckId);
  sfx.lock();
  leaveBuilder();
}

function leaveBuilder() {
  draft = null;
  if (draftFrom === 'play') play(); else collection('decks');
}

function shop() {
  const earned = CASH.dailyCap - leftToday(wallet);
  const price = (n: number) => `<span class="price">${ICON_CASH}<b>${n}</b></span>`;
  const buy = (n: number) => `<button class="btn ${wallet.cash >= n ? 'play' : 'ghost'}" disabled title="${t('shop.mock')}">${t('shop.buy')} ${price(n)}</button>`;
  const packs = [
    { id: 'basic' as const, sym: 'P' as Sym, n: 5, cost: 100 },
    { id: 'hero' as const, sym: 'R' as Sym, n: 5, cost: 150 },
    { id: 'mega' as const, sym: 'S' as Sym, n: 12, cost: 300, best: true },
  ];
  // Cartes du jour : 3 cartes neutres tirées selon la date (même choix pour tout le monde ce jour-là).
  const pool = Object.keys(CARDS).filter(id => !CARDS[id].hero);
  let h = [...dayKey()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const daily: string[] = [];
  // Carte de démonstration des finitions : une unité neutre avec une belle illustration.
  const showcase = pool.find(id => id === 'golem' || (CARDS[id].unit && id !== 'sentinelle')) ?? pool[0];
  while (daily.length < 3 && daily.length < pool.length) { const id = pool[h % pool.length]; h = (h * 16807 + 11) % 2147483647; if (!daily.includes(id)) daily.push(id); }
  show('shop', `<div class="screen shop-screen"><header>${back()}<h2>${t('shop.title')}</h2>${cashBadge()}</header>
    <div class="shop-earn"><span>${t('cash.today', { n: earned, max: CASH.dailyCap })}</span>
      <div class="earnbar"><i style="width:${(earned / CASH.dailyCap) * 100}%"></i></div><em>${t('cash.rule', { n: CASH.perWin, max: CASH.dailyCap })}</em></div>
    <div class="shop-body">
      <section><h3>${t('shop.packs')}</h3><div class="packs">${packs.map(p => `<div class="pack sym-${p.sym}">
        ${p.best ? `<span class="soon">${t('shop.best')}</span>` : ''}
        <div class="crate"><i>${SYM_ICON[p.sym]}</i><b>×${p.n}</b></div>
        <h4>${t(`shop.pack.${p.id}`)}</h4><p>${t(`shop.pack.${p.id}.sub`)}</p>${buy(p.cost)}</div>`).join('')}</div></section>
      <section class="daily"><h3>${t('shop.daily')}</h3><div class="dailies">${daily.map(id => `<div class="offer">${cardHTML(id, '', `data-zoom="${id}"`)}${buy(40)}</div>`).join('')}</div></section>
    </div>
    <section><h3>${t('shop.skins')}</h3><p class="sub">${t('shop.skins.sub')}</p><div class="skins">${SKINS.map(k => `<div class="skin sym-${HEROES[k.hero].sym}" style="--skin-bg:${k.bg}">
      <div class="skin-pics"><i class="before">${HERO_ICON[k.hero]}</i><span>→</span><i>${heroPic(k.hero, k.id)}</i></div>
      <h4>${t(`skin.${k.id}`)}</h4><p>${heroTxt(k.hero).name}</p>${buy(k.price)}</div>`).join('')}</div></section>
    <div class="shop-body">
      <section><h3>${t('shop.finishes')}</h3><p class="sub">${t('shop.finishes.sub')}</p><div class="finishes">${FINISHES.map(f => `<div class="offer">
        ${cardHTML(showcase, `f-${f.id}`)}<b>${t(`fin.${f.id}`)}</b>
        ${f.id === 'full' ? `<em>${t('fin.fullHint')}</em><span class="tag">${t('shop.packOnly')}</span>` : f.price ? buy(f.price) : `<span class="tag">${t('shop.base')}</span>`}</div>`).join('')}</div></section>
      <section class="odds"><h3>${t('shop.odds')}</h3><p class="sub">${t('shop.odds.sub')}</p>
        ${FINISHES.map(f => `<div class="odd f-${f.id}"><b>${t(`fin.${f.id}`)}</b><div class="obar"><i style="width:${Math.max(1.5, f.chance * 100)}%"></i></div>
          <strong>${(f.chance * 100).toLocaleString(getLang(), { maximumFractionDigits: 1 })} %</strong>
          <span>${f.chance < .5 ? t('odds.oneIn', { n: Math.round(1 / f.chance) }) : ''} · ${t(f.units ? 'odds.units' : 'odds.all')}</span></div>`).join('')}
        <p class="sub">${t('odds.mega')}<br>${t('odds.note')}</p></section>
    </div>
    <p class="hint">${t('shop.mock')}</p></div>`);
}

// ------------------------------------------------------------ profil : avatar, pseudo et statistiques

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

function profileScreen() {
  const s = profile.stats, a = profile.avatar;
  const avatars = [...HERO_IDS.map(h => ({ hero: h, skin: undefined as SkinId | undefined })), ...SKINS.map(k => ({ hero: k.hero, skin: k.id as SkinId | undefined }))];
  const syms = s.syms.R + s.syms.P + s.syms.S, duels = s.duels.won + s.duels.lost + s.duels.tied;
  const fav = favoriteHero(s);
  const tile = (v: string | number, k: UiKey) => `<div class="pf-tile"><b>${v}</b><span>${t(k)}</span></div>`;
  show('profile', `<div class="screen profile-screen">
    <header>${back()}<h2>${t('pf.title')}</h2></header>
    <div class="pf-body">
      <section class="pf-id">
        ${avatar('pf-pic')}
        <label class="pf-name"><small>${t('pf.name')}</small>
          <input id="pfname" maxlength="${NAME_MAX}" placeholder="${t('pf.defaultName')}" value="${esc(profile.name)}" spellcheck="false" autocomplete="off"></label>
        <div class="pf-title">${myTitle() || '&nbsp;'}</div>
        <small>${t('pf.avatar')}</small>
        <div class="pf-avatars">${avatars.map(v => `<button class="${v.hero === a.hero && v.skin === a.skin ? 'on' : ''}" data-avatar="${v.hero}:${v.skin ?? ''}"
          title="${v.skin ? t(`skin.${v.skin}`) : heroTxt(v.hero).name}"><i>${heroPic(v.hero, v.skin)}</i></button>`).join('')}</div>
        <small>${t('pf.frameSlot')}</small>
        <div class="pf-frames">${[{ id: '' } as Goal, ...FRAMES].map(g => { const ok = !g.cond || isUnlocked(g, s), on = g.id === shownFrame(profile);
          return `<button class="${on ? 'on' : ''}${ok ? '' : ' locked'}" data-frame="${g.id}" ${ok ? '' : 'disabled'} title="${goalTip(g, 'fr', 'pf.none')}">
            <i class="av fr-${g.id || 'none'}"></i></button>`; }).join('')}</div>
        <p class="hint">${t('pf.local')}</p>
      </section>
      <section class="pf-stats">
        <div class="pf-tiles">
          ${tile(s.games, 'pf.games')}${tile(s.wins, 'pf.wins')}${tile(s.losses, 'pf.losses')}${tile(`${pctOf(s.wins, s.games)} %`, 'pf.winrate')}
          ${tile(s.bestStreak, 'pf.best')}${tile(s.streak > 0 ? `+${s.streak}` : s.streak, 'pf.streak')}${tile(`${pctOf(s.duels.won, duels)} %`, 'pf.duels')}${tile(s.fastestWin ? mmss(s.fastestWin) : '–', 'pf.fastest')}
          ${tile(s.dealt, 'pf.dealt')}${tile(s.games ? Math.round(s.dealt / s.games) : 0, 'pf.dealtAvg')}${tile(s.draws, 'pf.draws')}${tile(s.forfeits, 'pf.forfeits')}
        </div>
        <div class="pf-cols">
          <div><h3>${t('pf.syms')}</h3>
            ${(['R', 'P', 'S'] as const).map(k => `<div class="bar sym-${k}"><span>${symName(k)}</span><i style="width:${pctOf(s.syms[k], syms)}%"></i><b>${pctOf(s.syms[k], syms)}%</b></div>`).join('')}
            <h3>${t('pf.bot')}</h3><p class="pf-bot">${DIFFS.map(d => `<span>${diffName(d)} <b>${s.vsBot[d] ?? 0}</b></span>`).join('')}</p></div>
          <div><h3>${t('pf.heroes')}</h3>
            ${HERO_IDS.map(h => { const x = s.heroes[h] ?? { games: 0, wins: 0 }; return `<div class="pf-hero sym-${HEROES[h].sym}${h === fav ? ' fav' : ''}"><i class="dt-pic">${HERO_ICON[h]}</i>
              <b>${heroTxt(h).name}</b><span>${t('pf.heroLine', { g: x.games, w: x.wins, p: pctOf(x.wins, x.games) })}</span>${h === fav ? `<em>${t('pf.fav')}</em>` : ''}</div>`; }).join('')}</div>
        </div>
        <div><h3>${t('pf.titles')}</h3><div class="pf-titles">${[{ id: '' } as Goal, ...TITLES].map(g => { const ok = !g.cond || isUnlocked(g, s), on = g.id === shownTitle(profile);
          return `<button class="${on ? 'on' : ''}${ok ? '' : ' locked'}" data-title="${g.id}" ${ok ? '' : 'disabled'} title="${goalTip(g, 'ti', 'pf.none')}">
            <b>${g.id ? t(`ti.${g.id}` as UiKey) : t('pf.none')}</b>${g.cond && !ok ? `<span>${Math.min(g.cur(s), g.target)} / ${g.target}</span>` : ''}</button>`; }).join('')}</div></div>
      </section>
    </div></div>`);
}

/** Infobulle d'une récompense : son nom, puis la condition pour la débloquer. */
function goalTip(g: Goal, pre: string, none: UiKey) {
  if (!g.cond) return t(none);
  return `${t(`${pre}.${g.id}` as UiKey)} · ${t(`cond.${g.cond}` as UiKey, { n: g.target })}`;
}

const volSlider = (id: string, label: string, v: number) => `<label class="set-row"><span>${label}</span>
  <input type="range" id="${id}" min="0" max="100" step="5" value="${v}"><b id="${id}-v">${v} %</b></label>`;

function settings() {
  const slider = volSlider;
  show('settings', `<div class="panel settings">
    <h2>${t('set.title')}</h2>
    ${slider('vol-sfx', t('set.sfx'), sfxPct)}
    ${slider('vol-music', t('set.music'), musicPct)}
    <div class="set-row"><span>${t('set.lang')}</span>
      <div class="langs">${LANGS.map(l => `<button class="fchip ${l === getLang() ? 'on' : ''}" data-lang="${l}" lang="${l}">${langName(l)}</button>`).join('')}</div></div>
    <p class="hint">${t('set.saved')}</p>
    <button class="btn play" data-back>${t('ok')}</button></div>`);
}

function end(r: MatchResult) {
  const won = r.winner === 0;
  const before = profile.stats;
  profile.stats = recordGame(profile.stats, {
    outcome: won ? 'win' : r.winner === 'draw' ? 'draw' : 'loss', forfeit: r.forfeit, hero: r.hero, diff, seconds: r.seconds,
    syms: r.stats.syms, duels: { won: r.stats.wins, lost: r.stats.losses, tied: r.stats.ties }, dealt: r.stats.dealt,
  });
  saveProfile(profile);
  const unlocks = [...newlyUnlocked(TITLES, before, profile.stats).map(id => t(`ti.${id}` as UiKey)),
    ...newlyUnlocked(FRAMES, before, profile.stats).map(id => `${t('pf.frameSlot')} ${t(`fr.${id}` as UiKey)}`)];
  let gained = 0;
  if (won) { const res = rewardWin(wallet); wallet = res.wallet; gained = res.gained; saveWallet(wallet); }
  const cashLine = !won ? '' : gained > 0
    ? `<div class="end-cash">${ICON_CASH}<b>${t('end.cash', { n: gained })}</b><span>${t('cash.today', { n: wallet.today, max: CASH.dailyCap })}</span></div>`
    : `<div class="end-cash capped">${ICON_CASH}<span>${t('end.cashCap', { max: CASH.dailyCap })}</span></div>`;
  won ? sfx.win() : sfx.lose();
  const s = r.stats;
  const total = Math.max(1, s.syms.R + s.syms.P + s.syms.S);
  setTimeout(() => {
    screen = 'end';
    overlay.hidden = false;
    overlay.innerHTML = `<div class="panel end ${won ? 'won' : r.winner === 'draw' ? 'draw' : 'lost'}">
      <h2>${t(won ? 'end.win' : r.winner === 'draw' ? 'end.draw' : r.forfeit ? 'end.forfeit' : 'end.loss')}</h2>
      <p>${t('end.vs', { a: heroTxt(r.hero).name, b: heroTxt(r.foe).name })} · ${r.forfeit ? t('end.byForfeit', { r: r.rounds }) : r.timeout ? t('end.byTime') : t('end.byKO', { r: r.rounds, time: `${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')}` })}</p>
      ${cashLine}
      ${unlocks.map(x => `<div class="end-unlock">${t('pf.unlock', { x })}</div>`).join('')}
      <div class="stats">
        <div><b>${s.wins}</b><span>${t('end.wins')}</span></div>
        <div><b>${s.ties}</b><span>${t('end.ties')}</span></div>
        <div><b>${s.losses}</b><span>${t('end.losses')}</span></div>
        <div><b>${s.dealt}</b><span>${t('end.dealt')}</span></div>
      </div>
      <h3>${t('end.syms')}</h3>
      ${(['R', 'P', 'S'] as const).map(k => `<div class="bar sym-${k}"><span>${symName(k)}</span><i style="width:${(s.syms[k] / total) * 100}%"></i><b>${Math.round((s.syms[k] / total) * 100)}%</b></div>`).join('')}
      <p class="hint">${t('end.hint')}</p>
      <div class="row"><button class="btn play" id="again">${t('end.again')}</button><button class="btn ghost" data-menu>${t('menu')}</button></div>
    </div>`;
  }, 600);
}


// ------------------------------------------------------------ abandon (tous les modes)

let ffTimer = 0;
/** Demande confirmation. La partie continue pendant ce temps (en ligne, on ne pourra pas la mettre en pause). */
function askForfeit() {
  if (screen !== 'game' || !view || !overlay.hidden) return;
  sfx.click();
  if (tutoMode) { menu(); return; }
  overlay.hidden = false;
  overlay.innerHTML = `<div class="panel confirm">
    <h2>${t('ff.title')}</h2>
    <p>${t('ff.text')}</p>
    <div class="row"><button class="btn ghost" id="ffNo">${t('ff.no')}</button>
    <button class="btn danger" id="ffYes" disabled>${t('ff.yes')} <b class="ffn">2</b></button></div></div>`;
  let n = 2;
  clearInterval(ffTimer);
  ffTimer = window.setInterval(() => {
    const yes = overlay.querySelector<HTMLButtonElement>('#ffYes');
    if (!yes) { clearInterval(ffTimer); return; }
    n--;
    if (n > 0) { yes.querySelector('.ffn')!.textContent = String(n); sfx.tick(); }
    else { clearInterval(ffTimer); yes.disabled = false; yes.textContent = t('ff.yesArmed'); yes.classList.add('armed'); sfx.trap(); }
  }, 1000);
}

function closeForfeit() {
  clearInterval(ffTimer);
  if (screen !== 'game') return;
  overlay.hidden = true;
  overlay.innerHTML = '';
}

stage.addEventListener('click', e => {
  const t = e.target as HTMLElement;
  if (t.closest('#forfeitBtn')) askForfeit();
  else if (t.closest('#gameSetBtn')) gameSettings();
});

/** Réglages du son pendant la partie (le chrono continue). */
function gameSettings() {
  if (screen !== 'game' || !view || !overlay.hidden) return;
  sfx.click();
  overlay.hidden = false;
  overlay.innerHTML = `<div class="panel settings">
    <h2>${t('set.title')}</h2>
    ${volSlider('vol-sfx', t('set.sfx'), sfxPct)}
    ${volSlider('vol-music', t('set.music'), musicPct)}
    <p class="hint">${t('set.inGame')}</p>
    <button class="btn play" id="setClose">${t('set.resume')}</button></div>`;
}

// ------------------------------------------------------------ entrées

function go(to: string) {
  sfx.click();
  if (to === 'title') title();
  else if (to === 'menu') menu();
  else if (to === 'play') play();
  else if (to === 'collection') collection();
  else if (to === 'shop') shop();
  else if (to === 'ranked') ranked();
  else if (to === 'ranked-ladder') ranked('ladder');
  else if (to === 'settings') settings();
  else if (to === 'profile') profileScreen();
  else if (to === 'tuto') launchTuto();
  else if (to === 'builder-back') leaveBuilder();
}

overlay.addEventListener('click', e => {
  const el = e.target as HTMLElement;
  const q = (s: string) => el.closest<HTMLElement>(s);
  if (screen === 'title') { enterFromTitle(); return; }
  const btn = q('[data-go]'), pick = q('[data-pick]'), edit = q('[data-edit]'), dif = q('[data-diff]');
  const tab = q('[data-tab]'), kind = q('[data-kind]'), ch = q('[data-chero]'), nh = q('[data-newhero]');
  const add = q('[data-add]'), rem = q('[data-remove]');
  if (q('.zoom')) { if (!q('.zoom .card')) closeZoom(); return; }
  const zc = q('[data-zoom]');
  if (zc) { openZoom(zc.dataset.zoom!); return; }
  if (q('#ffNo') || q('#setClose')) { sfx.click(); closeForfeit(); return; }
  if (q('#ffYes')) { if (!(q('#ffYes') as HTMLButtonElement).disabled) { closeForfeit(); view?.forfeit(); } return; }
  const rtab = q('[data-rtab]');
  if (rtab) { sfx.click(); ranked(rtab.dataset.rtab as 'board' | 'ladder'); return; }
  if (btn) go(btn.dataset.go!);
  else if (pick) { deckId = pick.dataset.pick!; store.set('deck', deckId); sfx.select(); play(); }
  else if (edit) { const d = decks.find(x => x.id === edit.dataset.edit); if (d) { sfx.click(); openBuilder(d, screen); } }
  else if (dif) { diff = dif.dataset.diff as Difficulty; store.set('diff', diff); sfx.click(); play(); }
  else if (q('#launch')) { sfx.lock(); launch(); }
  else if (tab) { sfx.click(); collection(tab.dataset.tab as 'cards' | 'decks'); }
  else if (kind) { colKind = kind.dataset.kind as CardKind | 'all'; sfx.click(); collection('cards'); }
  else if (ch) { colHero = ch.dataset.chero as HeroId | 'all'; sfx.click(); collection('cards'); }
  else if (q('[data-newdeck]')) { sfx.click(); heroPick(); }
  else if (nh) { const hero = nh.dataset.newhero as HeroId; sfx.select(); openBuilder({ id: newDeckId(), name: t('deck.new'), hero, cards: [] }, 'collection'); }
  else if (add && draft) { const id = add.dataset.add!; if (canAdd(draft, id)) { draft.cards.push(id); sfx.select(); builder(); } }
  else if (rem && draft) { const i = draft.cards.indexOf(rem.dataset.remove!); if (i >= 0) { draft.cards.splice(i, 1); sfx.click(); builder(); } }
  else if (q('[data-skin]') && draft) { draft.skin = q('[data-skin]')!.dataset.skin || undefined; sfx.click(); builder(); }
  else if (q('#savedeck')) saveDraft();
  else if (q('#deldeck') && draft) {
    decks = decks.filter(x => x.id !== draft!.id);
    saveDecks(decks);
    sfx.click(); leaveBuilder();
  }
  else if (q('[data-avatar]')) { const [hero, skin] = q('[data-avatar]')!.dataset.avatar!.split(':'); profile.avatar = { hero: hero as HeroId, skin: skin || undefined }; saveProfile(profile); sfx.select(); profileScreen(); }
  else if (q('[data-title]')) { profile.title = q('[data-title]')!.dataset.title!; saveProfile(profile); sfx.select(); profileScreen(); }
  else if (q('[data-frame]')) { profile.frame = q('[data-frame]')!.dataset.frame!; saveProfile(profile); sfx.select(); profileScreen(); }
  else if (q('[data-lang]')) { setLang(q('[data-lang]')!.dataset.lang as Lang); sfx.click(); settings(); }
  else if (q('#mute')) { applyMute(!isMuted()); sfx.click(); menu(); }
  else if (q('#again')) { sfx.lock(); launch(); }
  else if (q('[data-back]') || q('[data-menu]')) { sfx.click(); menu(); }
});

overlay.addEventListener('contextmenu', e => {
  const rem = (e.target as HTMLElement).closest<HTMLElement>('[data-add]');
  if (!rem || !draft) return;
  e.preventDefault();
  const i = draft.cards.lastIndexOf(rem.dataset.add!);
  if (i >= 0) { draft.cards.splice(i, 1); sfx.click(); builder(); }
});

// ---- atelier : glisser-déposer et aperçu de carte au survol de la liste
let dragging: { id: string; from: 'pool' | 'deck' } | null = null;
overlay.addEventListener('dragstart', e => {
  const el = e.target as HTMLElement;
  const pool = el.closest<HTMLElement>('[data-add]'), row = el.closest<HTMLElement>('[data-remove]');
  if (!draft || (!pool && !row)) return;
  dragging = pool ? { id: pool.dataset.add!, from: 'pool' } : { id: row!.dataset.remove!, from: 'deck' };
  e.dataTransfer?.setData('text/plain', dragging.id);
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  hidePreview();
  if (dragging.from === 'pool') overlay.querySelector('.b-deck')?.classList.add('dropzone');
});
overlay.addEventListener('dragend', () => { dragging = null; overlay.querySelector('.b-deck')?.classList.remove('dropzone', 'over'); });
overlay.addEventListener('dragover', e => {
  if (!dragging) return;
  const inDeck = !!(e.target as HTMLElement).closest('[data-drop]');
  // Depuis la réserve : on dépose dans le deck. Depuis le deck : on dépose n'importe où ailleurs pour retirer.
  if (inDeck === (dragging.from === 'pool')) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'; }
  overlay.querySelector('.b-deck')?.classList.toggle('over', inDeck && dragging.from === 'pool');
});
overlay.addEventListener('drop', e => {
  if (!dragging || !draft) return;
  e.preventDefault();
  const { id, from } = dragging;
  dragging = null;
  if (from === 'pool' && canAdd(draft, id)) { draft.cards.push(id); sfx.select(); }
  else if (from === 'deck') { const i = draft.cards.lastIndexOf(id); if (i >= 0) { draft.cards.splice(i, 1); sfx.click(); } }
  builder();
});

function hidePreview() { const p = overlay.querySelector<HTMLElement>('.b-preview'); if (p) p.hidden = true; }
overlay.addEventListener('mouseover', e => {
  const row = (e.target as HTMLElement).closest<HTMLElement>('.b-list [data-remove]');
  const prev = overlay.querySelector<HTMLElement>('.b-preview');
  if (!prev) return;
  if (!row || dragging) { prev.hidden = true; return; }
  if (prev.dataset.id !== row.dataset.remove) { prev.innerHTML = cardHTML(row.dataset.remove!); prev.dataset.id = row.dataset.remove; }
  prev.hidden = false;
  // Aligne la carte sur la ligne survolée (coordonnées de la scène, avant mise à l'échelle).
  const list = row.parentElement!;
  const top = list.offsetTop + row.offsetTop - list.scrollTop + row.offsetHeight / 2 - prev.offsetHeight / 2;
  prev.style.top = `${Math.max(0, Math.min(top, (prev.parentElement!.clientHeight) - prev.offsetHeight))}px`;
});

overlay.addEventListener('input', e => {
  const el = e.target as HTMLInputElement;
  if (el.id === 'deckname' && draft) draft.name = el.value;
  if (el.id === 'pfname') { profile.name = cleanName(el.value); saveProfile(profile); }
  if (el.id === 'vol-sfx' || el.id === 'vol-music') {
    const v = Number(el.value);
    overlay.querySelector(`#${el.id}-v`)!.textContent = `${v} %`;
    store.set(el.id, String(v));
    if (el.id === 'vol-sfx') { sfxPct = v; setSfxVolume(v / 100); }
    else { musicPct = v; setMusicVolume(v / 100); }
  }
});

// Petit son de test quand on lâche le curseur des effets.
overlay.addEventListener('change', e => { if ((e.target as HTMLElement).id === 'vol-sfx') sfx.select(); });

overlay.addEventListener('pointermove', e => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('.tilt');
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 18}deg`);
  el.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - 0.5) * 18}deg`);
});

function enterFromTitle() {
  sfx.jingle();
  overlay.firstElementChild?.classList.add('leaving');
  setTimeout(menu, 350);
  screen = 'menu';
}

addEventListener('keydown', e => {
  if (screen === 'title' && !e.repeat) { e.preventDefault(); enterFromTitle(); return; }
  if (e.key !== 'Escape' || (e.target as HTMLElement).tagName === 'INPUT') return;
  if (overlay.querySelector('.zoom')) { closeZoom(); return; }
  if (screen === 'game') { overlay.hidden ? askForfeit() : closeForfeit(); return; }
  if (screen === 'builder') go('builder-back');
  else if (screen === 'play' || screen === 'collection' || screen === 'shop' || screen === 'ranked' || screen === 'profile' || screen === 'settings') go('menu');
});

// ------------------------------------------------------------ zoom d'une carte de la collection

function openZoom(id: string) {
  closeZoom();
  sfx.select();
  const kws = cardKeywords(id);
  const el = document.createElement('div');
  el.className = 'zoom';
  el.innerHTML = `<div class="zoom-card">${cardHTML(id, 'big zoomed')}
    ${kws.length ? `<aside class="kwtip">${kws.map(k => `<p><b>${k}</b>${keywords()[k]}</p>`).join('')}</aside>` : ''}</div>
    <p class="zoom-hint">${t('zoom.close')}</p>`;
  overlay.appendChild(el);
}
function closeZoom() { overlay.querySelector('.zoom')?.remove(); }

title();
