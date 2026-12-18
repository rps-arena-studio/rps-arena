import './style.css';
import { getView, setView, type ViewMode } from './ui/view';
import './shop.css';
import type { Difficulty } from './engine/ai';
import { deckProblems } from './engine/engine';
import { CARDS, HEROES } from './engine/data';
import { RULES, type CardKind, type HeroId, type Sym } from './engine/types';
import { canAdd, copies, HERO_IDS, isValid, loadDecks, newDeckId, poolFor, saveDecks, type SavedDeck } from './ui/decks';
import { isMuted, setMuted, setSfxVolume, sfx } from './ui/audio';
import { setMusicMuted, setMusicVolume, setTrack } from './ui/music';
import { startBackground } from './ui/background';
import { cardHTML, cardKeywords, GameView, setCardFinishes, type MatchResult } from './ui/game';
import { cardName, deckLabel, diffName, fromEngine, getLang, hero as heroTxt, keywords, langName, LANGS, setLang, symName, t, type Lang } from './i18n';
import { TUTORIAL } from './ui/tutorial';
import type { UiKey } from './i18n/fr';
import { FINISHES, SKINS, heroPic, type Finish, type SkinId } from './ui/cosmetics';
import { cleanName, favoriteHero, FRAMES, isUnlocked, loadProfile, NAME_MAX, newlyUnlocked, pctOf, recordGame, saveProfile, shownFrame, shownTitle, TITLES, type Goal } from './ui/profile';
import { CASH, credit, dayKey, leftToday, loadWallet, rewardWin, saveWallet, spend } from './ui/wallet';
import { addFinish, addPack, canBeFull, has as hasFinish, loadCollection, PACKS, PITY, progress, REFUND, rollPack, saveCollection, shownFinish, type PackId } from './ui/packs';
import { playOpening } from './ui/opening';
import { DEV_CASH_AMOUNT, devCashButton } from './ui/devcash'; // DEV_CASH
import { RANK_IDS, RANKED, RANK_MIN, rankOf, type RankId } from './engine/ranks';
import { cardArt } from './ui/cardart';
import { CARD_ICON, HERO_ICON, ICON_BOOK, ICON_CASH, ICON_EXIT, ICON_FRIENDS, ICON_GEAR, ICON_TROPHY, RANK_ICON, ICON_SOUND_OFF, ICON_SOUND_ON, SYM_ICON } from './ui/icons';
import { createProfile, initAccount, isOnline, myEmail, myId, myProfile, needsUsername, onAccountChange, pushCosmetics, signIn, signOut, signUp } from './net/account';
import {
  challengeCancel, challengeRespond, challengeSend, challengeState, friendRemove, friendRequest, friendRespond, friendsList, leaderboard, myRanked,
  heartbeat, pendingChallenges, queueJoin, queueLeave, queuePoll, type BoardRow, type Challenge, type Friend, type MyRanked, type QueueMode,
} from './net/api';
import { NetMatch } from './net/match';
import { presenceOf, setPresence, startSocial, stopSocial } from './net/social';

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

type Screen = 'title' | 'menu' | 'play' | 'collection' | 'builder' | 'shop' | 'ranked' | 'profile' | 'settings' | 'game' | 'end'
  | 'account' | 'friends' | 'queue';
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
let collectionState = loadCollection();
setCardFinishes(id => { const f = shownFinish(collectionState, id); return f === 'normal' ? '' : `f-${f}`; });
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
  setPresence('menu');
  overlay.hidden = false;
  overlay.innerHTML = html;
  updateBadges();
  showIncoming();
  tweenCash();
}

function clearGame() {
  view?.destroy();
  view = null;
  net?.close();
  net = null;
  tutoMode = false;
  stage.innerHTML = '';
  stage.classList.remove('deciding');
}

const back = (to = 'menu') => `<button class="btn ghost backbtn" data-go="${to}">${t('back')}</button>`;
/** Solde de billets, affiché dans le menu et la boutique. */
const cashBadge = () => `<div class="cash-badge" title="${t('cash.today', { n: CASH.dailyCap - leftToday(wallet), max: CASH.dailyCap })}">${ICON_CASH}<b>${cashShown}</b></div>`;
/** Photo de profil avec son contour. */
const avatar = (cls = '') => `<i class="dt-pic av ${cls} fr-${shownFrame(profile) || 'none'}">${heroPic(profile.avatar.hero, profile.avatar.skin)}</i>`;
const myName = () => profile.name || t('pf.defaultName');
const myTitle = () => { const id = shownTitle(profile); return id ? t(`ti.${id}` as UiKey) : ''; };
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
      <div class="plate">
        <button class="pf-chip" data-go="profile" title="${t('pf.open')}">${avatar()}
          <span><b>${esc(isOnline() ? myProfile()!.username : myName())}</b>${myTitle() ? `<em>${myTitle()}</em>` : ''}<small>${t('pf.chip', { w: profile.stats.wins, l: profile.stats.losses })}</small></span></button>
        <button class="plate-net ${isOnline() ? 'on' : ''}" data-go="account" title="${t('acc.title')}"><i class="dot ${isOnline() ? 'menu' : 'off'}"></i>
          <span>${isOnline() ? t('fr.online') : t('acc.chipOff')}</span><em>${isOnline() ? t('acc.manage') : t('acc.connect')}</em></button>
      </div>
      <nav class="dock">
        <button class="dock-btn ${profile.stats.games === 0 ? 'hot' : ''}" data-go="tuto">${ICON_BOOK}<b>${t('menu.tuto')}</b></button>
        <button class="dock-btn" data-go="friends">${ICON_FRIENDS}<b>${t('menu.friends')}</b><span class="badge" hidden>0</span></button>
        <button class="dock-btn" data-go="ranked">${ICON_TROPHY}<b>${t('menu.ranks')}</b></button>
        <button class="dock-btn" data-go="settings">${ICON_GEAR}<b>${t('menu.settings')}</b></button>
        <i class="dock-sep"></i>
        <button class="dock-btn sq" id="mute" title="${t(isMuted() ? 'sound.on' : 'sound.off')}" aria-label="${t(isMuted() ? 'sound.on' : 'sound.off')}">${isMuted() ? ICON_SOUND_OFF : ICON_SOUND_ON}</button>
        <button class="dock-btn sq" data-go="title" title="${t('menu.title')}" aria-label="${t('menu.title')}">${ICON_EXIT}</button>
      </nav>
    </div>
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
        <div class="mode on sym-S">
          <div class="m-head"><b>${t('play.quick')}</b><span>${t('play.quick.sub')}</span></div>
          <button class="btn play" data-queue="quick" ${cur ? '' : 'disabled'}>${t('play.search')}</button>
        </div>
        <div class="mode on ranked-mode sym-R"><div class="m-head"><b>${t('play.ranked')}</b><span>${t('play.ranked.sub')}</span></div>
          ${(() => {
            if (!isOnline()) return `<p class="hint">${t('acc.needed')}</p>`;
            if (!myRank) return '';
            const rk = rankLabel(myRank.rating, myRank.games, myRank.place);
            return `<p class="m-rank">${rk.id ? RANK_ICON[rk.id] : ''}${myRank.games < RANKED.placements
              ? t('rk.placements', { n: myRank.games, max: RANKED.placements })
              : t('play.rankLine', { rank: rk.text, r: Math.round(myRank.rating) })}</p>`;
          })()}
          <div class="row tight"><button class="btn play" data-queue="ranked" ${cur ? '' : 'disabled'}>${t('play.search')}</button>
          <button class="btn ghost" data-go="ranked-ladder">${t('play.ranked.see')}</button></div></div>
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
  setPresence('game');
  view = new GameView(stage, d.hero, foe, diff, h => bg.setHeat(h), end, d.cards, undefined, heroPic(d.hero, d.skin),
    { pic: heroPic(profile.avatar.hero, profile.avatar.skin), name: myName(), title: myTitle(), frame: shownFrame(profile) || 'none' }, undefined, d.skin);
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

/** Classement de la saison (chargé à l'ouverture de l'écran). */
let board: BoardRow[] | null = null;
let boardErr = false;

function loadBoard() {
  board = null;
  boardErr = false;
  void Promise.all([leaderboard(100), isOnline() ? myRanked() : Promise.resolve(null)])
    .then(([b, me]) => { board = b; if (me) myRank = me; })
    .catch(() => { boardErr = true; })
    .finally(() => { if (screen === 'ranked' && overlay.querySelector('.rk-board')) ranked('board'); });
}

function ranked(tab: 'board' | 'ladder' = 'board') {
  const body = tab === 'board'
    ? `<div class="rk-board">
        ${(() => {
          if (!isOnline()) return `<div class="rk-me"><div class="rk-q">?</div><div><b>${t('rk.you')} · ${t('rk.unranked')}</b>
            <span>${t('rk.loginToRank')}</span></div><button class="btn play small" data-go="account">${t('acc.login')}</button></div>`;
          const m = myRank;
          if (!m) return '';
          const rk = rankLabel(m.rating, m.games, m.place);
          return `<div class="rk-me ${rk.id ? 'rank-' + rk.id : ''}"><div class="rk-q">${rk.id ? RANK_ICON[rk.id] : '?'}</div>
            <div><b>${esc(myProfile()!.username)} · ${rk.text}${rk.id ? ` · ${Math.round(m.rating)}` : ''}</b>
            <span>${m.games < RANKED.placements ? t('rk.placements', { n: m.games, max: RANKED.placements })
              : t('rk.myLine', { w: m.wins, l: m.losses, d: m.draws, p: m.place ?? '?' })}</span></div></div>`;
        })()}
        ${board === null ? `<p class="hint">${t(boardErr ? 'rk.fail' : 'rk.loading')}</p>` : board.length === 0 ? `<p class="hint rk-empty">${t('rk.empty')}</p>`
          : `<div class="rk-scroll"><table class="rk-table"><thead><tr><th>${t('rk.place')}</th><th>${t('rk.player')}</th><th>${t('rk.rank')}</th><th>${t('rk.rating')}</th><th>${t('rk.wl')}</th></tr></thead>
          <tbody>${board.map(row => {
            const r = rankOf(row.rating, row.place);
            const me = row.user_id === myId();
            return `<tr class="rank-${r.id}${me ? ' me' : ''}"><td>${row.place}</td><td class="who">${HERO_ICON[row.avatar_hero] ?? ''}${esc(row.username)}</td>
              <td class="rk-cell">${RANK_ICON[r.id]}${rankName(r.id, r.division)}</td><td>${Math.round(row.rating)}</td><td>${row.wins} / ${row.losses}</td></tr>`;
          }).join('')}</tbody></table></div>`}</div>`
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
      <div class="colgrid">${cards.map(c => cardHTML(c.id, `${c.hero ? 'hero-card' : ''} f-${shownFinish(collectionState, c.id)}`, `data-zoom="${c.id}" data-fin="1"`)).join('') || `<p class="hint">${t('col.none')}</p>`}</div>
      <p class="hint">${t('col.count', { n: Object.keys(CARDS).length })} · ${t('col.finishes', progress(collectionState))}</p>`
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
            <span class="lc">${c.cost}</span><span class="li">${cardArt(id) || CARD_ICON[id] || ''}</span><span class="ln">${esc(cardName(id))}</span><span class="lx">×${copies(d.cards, id)}</span></li>`;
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

let packHero: HeroId | null = null;
let opening = false;

/** Offres du jour : 3 cartes dans une finition donnée, les mêmes pour tout le monde ce jour-là. */
function dailyOffers(): { id: string; finish: Finish; price: number }[] {
  const ids = Object.keys(CARDS);
  let h = [...dayKey()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const next = () => { h = (h * 16807 + 11) % 2147483647; return h; };
  const out: { id: string; finish: Finish; price: number }[] = [];
  const wanted: Finish[] = ['stripe', 'stripe', 'holo'];
  while (out.length < wanted.length) {
    const id = ids[next() % ids.length];
    if (!out.some(o => o.id === id)) out.push({ id, finish: wanted[out.length], price: FINISHES.find(f => f.id === wanted[out.length])!.price! });
  }
  return out;
}

type ShopTab = 'store' | 'skins' | 'odds';
let shopTab: ShopTab = 'store';
let shopTimer = 0;

/** Temps restant avant les offres de demain (minuit, heure locale), en HH:MM:SS. */
function untilMidnight() {
  const now = new Date(), next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  return [s / 3600, (s % 3600) / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
}

/**
 * Bouton d'achat avec son prix. Trop cher : il reste cliquable (pour pouvoir réagir), mais refuse
 * avec une secousse et un buzzer au lieu d'acheter (voir `denyBuy`).
 */
function buyBtn(n: number, attr: string) {
  const ok = wallet.cash >= n;
  return `<button class="sp-buy ${ok ? 'ok' : 'poor'}" ${ok ? attr : `data-poor="${n}" aria-disabled="true"`}
    aria-label="${ok ? t('shop.buy') : t('shop.poor', { n: n - wallet.cash })}"><span>${t('shop.buy')}</span><span class="price">${ICON_CASH}<b>${n}</b></span></button>`;
}

function shop() {
  const packs: { id: PackId; sym: Sym; best?: boolean }[] = [{ id: 'basic', sym: 'P' }, { id: 'hero', sym: 'R' }, { id: 'mega', sym: 'S', best: true }];
  const ph = packHero ?? currentDeck()?.hero ?? 'colosse';
  const left = PITY - collectionState.sinceHolo;
  const tab = (id: ShopTab, label: string) => `<button class="${shopTab === id ? 'on' : ''}" data-stab="${id}">${label}</button>`;
  const sachet = (sym: Sym, n: number) => `<div class="sp-sachet sym-${sym}"><div class="sp-sachet-top"></div>
    <div class="sp-sachet-body"><span class="sp-sachet-ico">${SYM_ICON[sym]}</span><em>×${n}</em></div></div>`;

  // Vitrine : deux rangées alignées sur la même grille de 3 colonnes (paquets, puis cartes du jour).
  const store = `<div class="sp-store sp-pane">
    <div class="sp-head"><h3>${t('shop.packs')}</h3>
      <span class="sp-chip" title="${t('odds.pity', { n: PITY })}">${t('shop.pity', { n: left })}
        <i class="sp-segs">${Array.from({ length: PITY }, (_, i) => `<i class="${i < collectionState.sinceHolo ? 'on' : ''}"></i>`).join('')}</i></span></div>
    <div class="sp-grid">${packs.map(p => `<article class="sp-tile sp-pack sym-${p.sym} ${p.best ? 'best' : ''}">
      ${p.best ? `<span class="sp-ribbon">${t('shop.best')}</span>` : ''}
      <div class="sp-art">${sachet(p.sym, PACKS[p.id].size)}</div>
      <div class="sp-info">
        <h4>${t(`shop.pack.${p.id}`)}</h4><p>${t(`shop.pack.${p.id}.sub`)}</p>
        ${p.id === 'hero' ? `<div class="ph-pick">${HERO_IDS.map(h => `<button class="${h === ph ? 'on' : ''}" data-packhero="${h}" title="${heroTxt(h).name}">${HERO_ICON[h]}</button>`).join('')}</div>` : ''}
        ${buyBtn(PACKS[p.id].cost, `data-buypack="${p.id}"`)}
      </div></article>`).join('')}</div>
    <div class="sp-head"><h3>${t('shop.daily')}</h3>
      <span class="sp-chip">${t('shop.refresh')} <b id="shTimer">${untilMidnight()}</b></span></div>
    <div class="sp-grid">${dailyOffers().map(o => `<article class="sp-tile sp-offer fin-${o.finish}">
      <div class="sp-art">${cardHTML(o.id, `f-${o.finish}`, `data-zoom="${o.id}"`)}</div>
      <div class="sp-info">
        <span class="sp-pill fin-${o.finish}">${t(`fin.${o.finish}`)}</span>
        <h4>${esc(cardName(o.id))}</h4><p>${t('shop.dailyNote')}</p>
        ${hasFinish(collectionState, o.id, o.finish) ? `<span class="sp-owned">${t('shop.owned')}</span>` : buyBtn(o.price, `data-buyfin="${o.id}:${o.finish}"`)}
      </div></article>`).join('')}</div>
  </div>`;

  const skins = `<section class="sp-pane"><p class="sub">${t('shop.skins.sub')}</p><div class="skins">${SKINS.map(k => `<div class="skin sym-${HEROES[k.hero].sym}" style="--skin-bg:${k.bg}">
      <div class="skin-pics"><i class="before">${HERO_ICON[k.hero]}</i><span>→</span><i>${heroPic(k.hero, k.id)}</i></div>
      <h4>${t(`skin.${k.id}`)}</h4><p>${heroTxt(k.hero).name}</p><span class="tag">${t('shop.skinFree')}</span></div>`).join('')}</div></section>`;

  const odds = `<div class="shop-body sp-pane">
      <section><h3>${t('shop.finishes')}</h3><p class="sub">${t('shop.finishes.sub')}</p><div class="finishes">${FINISHES.map(f => `<div class="offer">
        ${cardHTML('golem', `f-${f.id}`)}<b>${t(`fin.${f.id}`)}</b>
        ${f.id === 'full' ? `<em>${t('fin.fullHint')}</em>` : ''}<span class="tag">${t(f.id === 'normal' ? 'shop.base' : f.id === 'full' ? 'shop.packOnly' : 'shop.packOrDaily')}</span></div>`).join('')}</div></section>
      <section class="odds"><h3>${t('shop.odds')}</h3><p class="sub">${t('shop.odds.sub')}</p>
        ${FINISHES.map(f => `<div class="odd f-${f.id}"><b>${t(`fin.${f.id}`)}</b><div class="obar"><i style="width:${Math.max(1.5, f.chance * 100)}%"></i></div>
          <strong>${(f.chance * 100).toLocaleString(getLang(), { maximumFractionDigits: 1 })} %</strong>
          <span>${f.chance < .5 ? t('odds.oneIn', { n: Math.round(1 / f.chance) }) : ''} · ${t(f.units ? 'odds.units' : 'odds.all')}</span></div>`).join('')}
        <p class="sub">${t('odds.mega')}<br>${t('odds.pity', { n: PITY })}<br>${t('odds.refund', { a: REFUND.normal, b: REFUND.stripe, c: REFUND.holo, d: REFUND.full })}<br>${t('odds.note')}</p></section>
    </div>`;

  show('shop', `<div class="screen shop-screen tab-${shopTab}"><header class="sp-top"><div class="sp-left">${back()}<h2>${t('shop.title')}</h2></div>
      <nav class="tabs sp-tabs">${tab('store', t('shop.tab.store'))}${tab('skins', t('shop.skins'))}${tab('odds', t('shop.tab.odds'))}</nav>
      <div class="sp-right">${devCashButton() /* DEV_CASH */}${cashBadge()}</div></header>
    ${shopTab === 'store' ? store : shopTab === 'skins' ? skins : odds}
    ${shopTab === 'store' ? '' : `<p class="hint">${t('shop.cosmetic')}</p>`}
    </div>`);
  // Compte à rebours des offres du jour ; à minuit, la vitrine se renouvelle d'elle-même.
  clearInterval(shopTimer);
  const day = dayKey();
  shopTimer = window.setInterval(() => {
    const el = document.getElementById('shTimer');
    if (screen !== 'shop') { clearInterval(shopTimer); return; }
    if (dayKey() !== day) { if (!opening) shop(); return; }
    if (el) el.textContent = untilMidnight();
  }, 1000);
}

/** Achat refusé (pas assez de billets) : le bouton secoue la tête, buzzer, et le solde clignote en rouge. */
function denyBuy(btn: HTMLElement) {
  sfx.deny();
  for (const el of [btn, overlay.querySelector<HTMLElement>('.cash-badge')]) {
    if (!el) continue;
    el.classList.remove('denied');
    void el.offsetWidth;
    el.classList.add('denied');
  }
}

/** DEV_CASH — temporaire : +1000 billets à chaque clic (voir src/ui/devcash.ts). */
function devCash() {
  wallet = credit(wallet, DEV_CASH_AMOUNT);
  saveWallet(wallet);
  sfx.cash();
  shop();
}

/** Le solde affiché rejoint le vrai solde en comptant (en montant ou en descendant). */
let cashShown = wallet.cash;
let cashRaf = 0;
function tweenCash() {
  cancelAnimationFrame(cashRaf);
  const from = cashShown, to = wallet.cash;
  const el = overlay.querySelector<HTMLElement>('.cash-badge b');
  if (!el || from === to) { cashShown = to; return; }
  el.textContent = String(from);
  const badge = el.closest<HTMLElement>('.cash-badge')!;
  badge.classList.add(to > from ? 'gain' : 'spend');
  if (to > from) {
    // Le gain s'envole au-dessus du solde.
    const pop = document.createElement('span');
    pop.className = 'cash-pop';
    pop.textContent = `+${to - from}`;
    badge.appendChild(pop);
    setTimeout(() => pop.remove(), 1100);
  }
  const t0 = performance.now(), dur = Math.min(900, 300 + Math.abs(to - from) * 0.6);
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - (1 - k) ** 3;
    cashShown = Math.round(from + (to - from) * e);
    el.textContent = String(cashShown);
    if (k < 1) cashRaf = requestAnimationFrame(step);
    else badge.classList.remove('gain', 'spend');
  };
  cashRaf = requestAnimationFrame(step);
}

/** Achète et ouvre un paquet (avec l'animation). */
async function buyPack(id: PackId) {
  if (opening) return;
  const paid = spend(wallet, PACKS[id].cost);
  if (!paid) { sfx.deny(); return; }
  const hero = packHero ?? currentDeck()?.hero ?? 'colosse';
  const pulls = rollPack(id, Math.random, collectionState.sinceHolo, hero);
  const res = addPack(collectionState, pulls);
  // Tout est enregistré avant l'animation : fermer l'onglet en pleine ouverture ne fait rien perdre.
  collectionState = res.col;
  wallet = credit(paid, res.refund);
  saveCollection(collectionState);
  saveWallet(wallet);
  shop();
  opening = true;
  const sym: Sym = id === 'basic' ? 'P' : id === 'hero' ? 'R' : 'S';
  const next = await playOpening(document.getElementById('wrap')!, {
    pack: id, sym, results: res.results, refund: res.refund, againCost: wallet.cash >= PACKS[id].cost ? PACKS[id].cost : null,
  });
  opening = false;
  if (next === 'again') void buyPack(id);
  else if (next === 'collection') collection();
  else shop();
}

function buyFinish(id: string, f: Finish) {
  const offer = dailyOffers().find(o => o.id === id && o.finish === f);
  if (!offer || hasFinish(collectionState, id, f)) return;
  const paid = spend(wallet, offer.price);
  if (!paid) { sfx.deny(); return; }
  wallet = paid;
  collectionState = addFinish(collectionState, id, f);
  saveCollection(collectionState);
  saveWallet(wallet);
  sfx.cash();
  toastMsg(t('shop.gotFinish', { card: esc(cardName(id)), fin: t(`fin.${f}`) }));
  shop();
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
    <div class="set-row"><span>${t('set.view')}</span>
      <div class="langs">${(['arcade', 'arena'] as const).map(v => `<button class="fchip ${v === getView() ? 'on' : ''}" data-view="${v}">${t(`set.view.${v}`)}</button>`).join('')}</div></div>
    <p class="hint">${t('set.view.hint')}</p>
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


// ------------------------------------------------------------ en ligne : compte

const popup = document.getElementById('popup')!;
let authMode: 'login' | 'signup' = 'login';
let authMsg = '';
let authBusy = false;
/** Champs du formulaire, gardés quand l'écran se redessine (message d'erreur…). */
const authForm = { name: '', email: '', pass: '' };
/** Où aller une fois connecté (ex. retour à « Jouer »). */
let afterLogin: (() => void) | null = null;
const errText = (e: unknown) => {
  const code = e instanceof Error ? e.message : String(e);
  const key = `err.${code}` as UiKey;
  return t(key) === key ? t('err.unknown') : t(key);
};

/** Exige un compte en ligne : sinon ouvre l'écran de connexion, puis revient à `then`. */
function needAccount(then: () => void): boolean {
  if (isOnline()) return true;
  afterLogin = then;
  authMsg = '';
  accountScreen();
  return false;
}

function accountScreen() {
  if (!authForm.name) authForm.name = profile.name;
  const value = (id: string) => esc(id === 'accName' ? authForm.name : id === 'accEmail' ? authForm.email : authForm.pass);
  const field = (id: string, label: string, type: string, hint = '', extra = '') =>
    `<label class="acc-field"><small>${label}</small><input id="${id}" type="${type}" ${extra} value="${value(id)}" spellcheck="false" autocomplete="${type === 'password' ? (authMode === 'signup' ? 'new-password' : 'current-password') : id === 'accEmail' ? 'email' : 'nickname'}">${hint ? `<em>${hint}</em>` : ''}</label>`;
  let body: string;
  if (isOnline()) {
    body = `<p>${t('acc.loggedAs', { name: `<b>${esc(myProfile()!.username)}</b>` })}</p><p class="hint">${esc(myEmail())}</p>
      <div class="row"><button class="btn ghost danger" id="accLogout">${t('acc.logout')}</button><button class="btn play" data-go="menu">${t('ok')}</button></div>`;
  } else if (needsUsername()) {
    body = `<h3>${t('acc.pickName')}</h3><p class="hint">${t('acc.pickName.sub')}</p>
      ${field('accName', t('acc.username'), 'text', t('acc.usernameHint'), 'maxlength="16"')}
      <p class="acc-msg">${authMsg}</p>
      <div class="row tight"><button class="btn ghost" id="accLogout">${t('acc.logout')}</button><button class="btn play" id="accName-ok" data-submit ${authBusy ? 'disabled' : ''}>${t('acc.pickName.ok')}</button></div>`;
  } else {
    const signup = authMode === 'signup';
    body = `<p class="hint">${t('acc.sub')}</p>
      ${signup ? field('accName', t('acc.username'), 'text', t('acc.usernameHint'), 'maxlength="16"') : ''}
      ${field('accEmail', t('acc.email'), 'email', '', 'maxlength="120"')}
      ${field('accPass', t('acc.password'), 'password', signup ? t('acc.passwordHint') : '', 'maxlength="72"')}
      <p class="acc-msg">${authMsg}</p>
      <div class="row tight"><button class="btn ghost" data-go="menu">${t('back')}</button>
        <button class="btn play" id="accGo" data-submit ${authBusy ? 'disabled' : ''}>${authBusy ? t('acc.wait') : t(signup ? 'acc.signup' : 'acc.login')}</button></div>
      <button class="linkbtn" id="accSwitch">${t(signup ? 'acc.toLogin' : 'acc.toSignup')}</button>`;
  }
  show('account', `<div class="panel account"><h2>${t('acc.title')}</h2>${body}</div>`);
  [...overlay.querySelectorAll<HTMLInputElement>('input')].find(i => !i.value)?.focus();
}

async function submitAccount() {
  if (authBusy) return;
  const val = (id: string) => overlay.querySelector<HTMLInputElement>('#' + id)?.value ?? '';
  const name = val('accName').trim(), email = val('accEmail'), pass = val('accPass');
  Object.assign(authForm, { name, email, pass });
  authBusy = true;
  authMsg = '';
  accountScreen();
  try {
    if (needsUsername()) {
      await createProfile(name);
    } else if (authMode === 'signup') {
      if (!/^[A-Za-z0-9_À-ÖØ-öø-ÿ-]{3,16}$/.test(name)) throw new Error('bad_username');
      const r = await signUp(email, pass, name);
      if (!r.ok) throw new Error(r.code);
      if ('confirm' in r) { authMode = 'login'; authMsg = t('acc.confirm'); }
    } else {
      const r = await signIn(email, pass);
      if (!r.ok) throw new Error(r.code);
    }
  } catch (e) { authMsg = `<span class="bad">${errText(e)}</span>`; }
  authBusy = false;
  if (isOnline()) {
    authForm.pass = '';
    sfx.win();
    void pushCosmetics({ hero: profile.avatar.hero, skin: profile.avatar.skin, frame: shownFrame(profile), title: shownTitle(profile) });
    const next = afterLogin ?? menu;
    afterLogin = null;
    next();
  } else if (screen === 'account') accountScreen();
}

// ------------------------------------------------------------ en ligne : file d'attente

let queueMode: QueueMode | null = null;
let queueSince = 0;
let queueTimer = 0;
let myRank: MyRanked | null = null;

function refreshMyRank() {
  if (!isOnline()) { myRank = null; return; }
  void myRanked().then(r => { myRank = r; if (screen === 'play') play(); }).catch(() => { /* hors ligne */ });
}

/** Rang affiché pour une cote (« Non classé » pendant les placements). */
function rankLabel(rating: number, games: number, place?: number | null) {
  if (games < RANKED.placements) return { id: null as RankId | null, text: t('rk.unranked') };
  const r = rankOf(rating, place ?? undefined);
  return { id: r.id, text: rankName(r.id, r.division) };
}

async function startQueue(mode: QueueMode) {
  const d = currentDeck();
  if (!d) { play(); return; }
  if (!needAccount(() => void startQueue(mode))) return;
  stopQueue(false);
  queueMode = mode;
  queueSince = Date.now();
  queueScreen();
  try {
    const r = await queueJoin(mode, d.hero, d.cards);
    if (queueMode !== mode) return;
    if (r.status === 'match') return void launchOnline(r.match_id);
  } catch (e) { stopQueue(false); toastMsg(errText(e)); play(); return; }
  queueTimer = window.setInterval(() => void pollQueue(), 2000);
}

async function pollQueue() {
  if (!queueMode) return;
  if (screen === 'queue') queueScreen();
  try {
    const r = await queuePoll();
    if (!queueMode) return;
    if (r.status === 'match') launchOnline(r.match_id);
    else if (r.status === 'idle') { const m = queueMode; stopQueue(false); void startQueue(m); }
  } catch { /* coupure passagère : on réessaie au prochain tour */ }
}

function stopQueue(leave = true) {
  clearInterval(queueTimer);
  queueTimer = 0;
  if (queueMode && leave) void queueLeave().catch(() => { /* rien */ });
  queueMode = null;
}

function queueScreen() {
  const s = Math.floor((Date.now() - queueSince) / 1000);
  const html = `<div class="panel queue"><h2>${t('q.title')}</h2>
    <p class="q-mode">${t(queueMode === 'ranked' ? 'play.ranked' : 'play.quick')}</p>
    <div class="q-spin">${(['R', 'P', 'S'] as Sym[]).map((k, i) => `<i class="sym-${k}" style="--i:${i}">${SYM_ICON[k]}</i>`).join('')}</div>
    <p class="q-time">${t('q.waited', { t: mmss(s) })}</p><p class="hint">${t('q.hint')}</p>
    <div class="row"><button class="btn ghost" id="qCancel">${t('cancel')}</button></div></div>`;
  if (screen === 'queue') {
    const el = overlay.querySelector('.q-time');
    if (el) { el.textContent = t('q.waited', { t: mmss(s) }); return; }
  }
  show('queue', html);
}

// ------------------------------------------------------------ en ligne : la partie

let net: NetMatch | null = null;

let launching = '';
async function launchOnline(matchId: string) {
  // Le même avis peut arriver deux fois (temps réel + filet de sécurité) : une seule ouverture.
  if (launching === matchId || (net && net.id === matchId && screen === 'game')) return;
  launching = matchId;
  try { await openOnline(matchId); } finally { launching = ''; }
}

async function openOnline(matchId: string) {
  stopQueue(false);
  closePopup();
  clearGame();
  net?.close();
  show('queue', `<div class="panel queue"><h2>${t('q.found')}</h2><p>${t('net.connecting')}</p></div>`);
  sfx.jingle();
  let m: NetMatch;
  try { m = await new NetMatch(matchId).open(); } catch (e) { toastMsg(`${t('net.openFail')} ${errText(e)}`); menu(); return; }
  net = m;
  const myHero = m.heroes()[m.me], foeHero = m.heroes()[m.me === 0 ? 1 : 0];
  const d = currentDeck();
  const pic = heroPic(myHero, d && d.hero === myHero ? d.skin : undefined);
  screen = 'game';
  document.body.dataset.screen = 'game';
  setTrack('combat');
  setPresence('game');
  overlay.hidden = true;
  overlay.innerHTML = '';
  view = new GameView(stage, myHero, foeHero, diff, h => bg.setHeat(h), r => void onlineEnd(r, m), undefined, undefined, pic,
    { pic: heroPic(profile.avatar.hero, profile.avatar.skin), name: myName(), title: myTitle(), frame: shownFrame(profile) || 'none' }, m, d && d.hero === myHero ? d.skin : undefined);
  void view.start();
}

async function onlineEnd(r: MatchResult, m: NetMatch) {
  const won = r.winner === m.me;
  const draw = r.winner === 'draw';
  const before = profile.stats;
  profile.stats = recordGame(profile.stats, {
    outcome: won ? 'win' : draw ? 'draw' : 'loss', forfeit: r.forfeit, hero: r.hero, seconds: r.seconds,
    syms: r.stats.syms, duels: { won: r.stats.wins, lost: r.stats.losses, tied: r.stats.ties }, dealt: r.stats.dealt,
  });
  saveProfile(profile);
  const unlocks = [...newlyUnlocked(TITLES, before, profile.stats).map(id => t(`ti.${id}` as UiKey)),
    ...newlyUnlocked(FRAMES, before, profile.stats).map(id => `${t('pf.frameSlot')} ${t(`fr.${id}` as UiKey)}`)];
  let gained = 0;
  if (won) { const res = rewardWin(wallet); wallet = res.wallet; gained = res.gained; saveWallet(wallet); }
  won ? sfx.win() : sfx.lose();
  const foe = m.foe();
  const foeName = foe?.username ?? '?';
  screen = 'end';
  setPresence('menu');
  overlay.hidden = false;
  const panel = (extra: string) => `<div class="panel end ${won ? 'won' : draw ? 'draw' : 'lost'}">
      <h2>${t(won ? 'end.win' : draw ? 'end.draw' : r.forfeit ? 'end.forfeit' : 'end.loss')}</h2>
      <p class="end-mode">${t(`end.${m.mode}` as UiKey)} · ${t('end.vsName', { name: esc(foeName) })}</p>
      <p>${t('end.vs', { a: heroTxt(r.hero).name, b: heroTxt(r.foe).name })} · ${r.forfeit ? t('end.byForfeit', { r: r.rounds }) : r.timeout ? t('end.byTime') : t('end.byKO', { r: r.rounds, time: mmss(r.seconds) })}</p>
      ${extra}
      ${won ? (gained > 0 ? `<div class="end-cash">${ICON_CASH}<b>${t('end.cash', { n: gained })}</b><span>${t('cash.today', { n: wallet.today, max: CASH.dailyCap })}</span></div>`
        : `<div class="end-cash capped">${ICON_CASH}<span>${t('end.cashCap', { max: CASH.dailyCap })}</span></div>`) : ''}
      ${unlocks.map(x => `<div class="end-unlock">${t('pf.unlock', { x })}</div>`).join('')}
      <div class="stats">
        <div><b>${r.stats.wins}</b><span>${t('end.wins')}</span></div><div><b>${r.stats.ties}</b><span>${t('end.ties')}</span></div>
        <div><b>${r.stats.losses}</b><span>${t('end.losses')}</span></div><div><b>${r.stats.dealt}</b><span>${t('end.dealt')}</span></div>
      </div>
      <div class="row">${m.mode === 'friendly'
        ? (foe ? `<button class="btn play" data-challenge="${esc(foe.id)}" data-name="${esc(foeName)}">${t('end.rematch')}</button>` : '')
        : `<button class="btn play" data-queue="${m.mode}">${t('end.requeue')}</button>`}
        <button class="btn ghost" data-menu>${t('menu')}</button></div></div>`;
  overlay.innerHTML = panel(`<p class="hint">${t('fr.loading')}</p>`);
  // Résultat officiel du serveur : cote, rang, bilan entre amis.
  let extra = '';
  try {
    const fin = await m.final();
    const mine = fin.ratingChange?.find(c => c.side === m.me);
    if (mine && m.mode === 'ranked') {
      const a = Math.round(mine.before.rating), b = Math.round(mine.after.rating), dlt = b - a;
      extra += `<div class="end-rating"><b>${t('end.rating', { a, b, d: (dlt >= 0 ? '+' : '') + dlt })}</b>`;
      const g = mine.after.games;
      if (g < RANKED.placements) extra += `<span>${t('end.placement', { n: g, max: RANKED.placements })}</span>`;
      else {
        const rb = rankLabel(mine.before.rating, mine.before.games), ra = rankLabel(mine.after.rating, g);
        if (g === RANKED.placements) extra += `<span class="up">${ra.id ? RANK_ICON[ra.id] : ''}${t('end.placed', { rank: ra.text })}</span>`;
        else if (ra.text !== rb.text) extra += `<span class="${b > a ? 'up' : 'down'}">${ra.id ? RANK_ICON[ra.id] : ''}${t(b > a ? 'end.rankUp' : 'end.rankDown', { rank: ra.text })}</span>`;
        else extra += `<span>${ra.id ? RANK_ICON[ra.id] : ''}${ra.text}</span>`;
      }
      extra += '</div>';
      refreshMyRank();
    }
    if (foe) {
      const f = (await friendsList()).find(x => x.user_id === foe.id && x.relation === 'friend');
      if (f) extra += `<p class="end-h2h">${t('end.h2h', { name: esc(f.username), w: f.wins, l: f.losses, d: f.draws })}</p>`;
    }
  } catch { /* hors ligne : le résultat sera visible plus tard */ }
  if (screen === 'end' && net === m) overlay.innerHTML = panel(extra);
}

// ------------------------------------------------------------ en ligne : amis et défis

let friends: Friend[] | null = null;
let friendsNote = '';
let removing = '';

function refreshFriends(rerender = true) {
  if (!isOnline()) return;
  void friendsList().then(f => { friends = f; if (rerender && screen === 'friends') friendsScreen(); updateBadges(); })
    .catch(() => { /* hors ligne */ });
}

function updateBadges() {
  const n = (friends ?? []).filter(f => f.relation === 'incoming').length;
  const b = overlay.querySelector<HTMLElement>('[data-go="friends"] .badge');
  if (b) { b.textContent = String(n); b.hidden = n === 0; }
}

/** Statut d'un ami : la base fait foi pour « en partie », le temps réel accélère « en ligne ». */
const friendStatus = (f: Friend) => (f.in_game ? 'game' : presenceOf(f.user_id) ?? (f.online ? 'menu' : null));
const presenceTag = (f: Friend) => {
  const p = friendStatus(f);
  return `<span class="dot ${p ?? 'off'}">${t(p === 'game' ? 'fr.inGame' : p ? 'fr.online' : 'fr.offline')}</span>`;
};

function friendsScreen() {
  if (!needAccount(() => friendsScreen())) return;
  if (friends === null) refreshFriends();
  const list = friends ?? [];
  const pic = (f: Friend) => `<i class="dt-pic av fr-${FRAMES.some(x => x.id === f.frame) ? f.frame : 'none'}">${heroPic(f.avatar_hero, f.avatar_skin ?? undefined)}</i>`;
  const row = (f: Friend, actions: string, sub = '') => `<li class="friend"><div class="f-id">${pic(f)}<span><b>${esc(f.username)}</b>${sub}</span></div><div class="f-act">${actions}</div></li>`;
  const mine = list.filter(f => f.relation === 'friend');
  const inc = list.filter(f => f.relation === 'incoming');
  const out = list.filter(f => f.relation === 'outgoing');
  const d = currentDeck();
  show('friends', `<div class="screen friends-screen">
    <header>${back()}<h2>${t('fr.title')}</h2><span class="f-me">${t('fr.me', { name: `<b>${esc(myProfile()!.username)}</b>` })}</span></header>
    <div class="f-cols">
      <section class="f-main">
        <h3>${t('fr.list', { n: mine.length })}</h3>
        <ul class="f-list">${friends === null ? `<li class="hint">${t('fr.loading')}</li>` : mine.map(f => {
          const rk = rankLabel(f.rating ?? 0, f.ranked_games);
          const p = friendStatus(f);
          const tip = !d ? t('ch.noDeck') : p === 'game' ? t('fr.busyTip') : p ? '' : t('fr.offlineTip');
          return row(f, `<button class="btn play small" data-challenge="${f.user_id}" data-name="${esc(f.username)}" ${d && p !== 'game' ? '' : 'disabled'} ${tip ? `title="${tip}"` : ''}>${t('fr.challenge')}</button>
            <button class="btn ghost small ${removing === f.user_id ? 'danger' : ''}" data-unfriend="${f.user_id}">${t(removing === f.user_id ? 'fr.removeConfirm' : 'fr.remove')}</button>`,
            `${presenceTag(f)}<em class="f-rank">${rk.id ? RANK_ICON[rk.id] : ''}${rk.text}</em>
             <em class="f-h2h" title="${t('fr.h2hTip', { name: esc(f.username) })}">${t('fr.h2h', { w: f.wins, l: f.losses, d: f.draws })}</em>`);
        }).join('') || `<li class="hint">${t('fr.none')}</li>`}</ul>
        <p class="hint">${d ? t('fr.deck', { deck: esc(deckLabel(d)) }) : t('ch.noDeck')}</p>
      </section>
      <aside class="f-side">
        <h3>${t('fr.add')}</h3>
        <div class="f-add"><input id="friendName" maxlength="16" placeholder="${t('fr.addPh')}" spellcheck="false" autocomplete="off">
          <button class="btn play small" id="friendAdd" data-submit>${t('fr.addBtn')}</button></div>
        <p class="acc-msg">${friendsNote}</p>
        ${inc.length ? `<h3>${t('fr.incoming')}</h3><ul class="f-list">${inc.map(f => row(f,
          `<button class="btn play small" data-faccept="${f.user_id}">${t('fr.accept')}</button><button class="btn ghost small" data-fdecline="${f.user_id}">${t('fr.decline')}</button>`)).join('')}</ul>` : ''}
        ${out.length ? `<h3>${t('fr.outgoing')}</h3><ul class="f-list">${out.map(f => row(f,
          `<button class="btn ghost small" data-unfriend="${f.user_id}">${t('fr.cancelReq')}</button>`)).join('')}</ul>` : ''}
      </aside>
    </div></div>`);
}

async function addFriend() {
  const input = overlay.querySelector<HTMLInputElement>('#friendName');
  const name = input?.value.trim() ?? '';
  if (!name) return;
  try {
    const r = await friendRequest(name);
    friendsNote = r === 'sent' ? t('fr.sent', { name: esc(name) }) : r === 'pending' ? t('fr.pending', { name: esc(name) })
      : r === 'accepted' ? t('fr.nowFriends', { name: esc(name) }) : t('fr.already');
    sfx.select();
  } catch (e) { friendsNote = `<span class="bad">${errText(e)}</span>`; }
  refreshFriends();
  friendsScreen();
}

async function friendAction(fn: () => Promise<unknown>) {
  try { await fn(); sfx.click(); } catch (e) { friendsNote = `<span class="bad">${errText(e)}</span>`; }
  removing = '';
  refreshFriends();
}

// ---- défis : celui que j'ai envoyé, ceux que je reçois

let outgoing: { id: string; name: string; until: number; timer: number; away: boolean } | null = null;
const incoming: Challenge[] = [];
let shownIncoming: string | null = null;

function closePopup() {
  if (outgoing) { clearInterval(outgoing.timer); outgoing = null; }
  shownIncoming = null;
  popup.hidden = true;
  popup.innerHTML = '';
}

async function sendChallenge(to: string, name: string) {
  const d = currentDeck();
  if (!d) { play(); return; }
  try {
    const id = await challengeSend(to, d.hero, d.cards);
    const f = friends?.find(x => x.user_id === to);
    closePopup();
    outgoing = { id, name, until: Date.now() + 60_000, timer: window.setInterval(renderOutgoing, 500), away: !f || !friendStatus(f) };
    sfx.lock();
    renderOutgoing();
  } catch (e) { toastMsg(errText(e)); }
}

function renderOutgoing() {
  if (!outgoing) return;
  const s = Math.ceil((outgoing.until - Date.now()) / 1000);
  if (s <= 0) { void challengeCancel(outgoing.id).catch(() => { /* rien */ }); closePopup(); toastMsg(t('ch.expired')); return; }
  const txt = popup.querySelector('.ch-wait');
  if (txt) { txt.textContent = t('ch.waiting', { s }); return; }
  popup.hidden = false;
  popup.innerHTML = `<div class="panel challenge"><h2>${t('ch.sent', { name: esc(outgoing.name) })}</h2>
    <p class="ch-wait">${t('ch.waiting', { s })}</p>${outgoing.away ? `<p class="hint">${t('ch.away', { name: esc(outgoing.name) })}</p>` : ''}<p class="hint">${t('ch.friendly')}</p>
    <div class="row"><button class="btn ghost" id="chCancel">${t('ch.cancel')}</button></div></div>`;
}

function onChallengeUpdate(c: Challenge) {
  if (outgoing && c.id === outgoing.id) {
    const name = outgoing.name;
    if (c.status === 'accepted' && c.match_id) launchOnline(c.match_id);
    else if (c.status === 'declined') { closePopup(); toastMsg(t('ch.declined', { name: esc(name) })); }
    else if (c.status !== 'pending') closePopup();
  }
  // Défi reçu puis annulé par l'autre : on le retire.
  const i = incoming.findIndex(x => x.id === c.id);
  if (i >= 0 && c.status !== 'pending') {
    incoming.splice(i, 1);
    if (shownIncoming === c.id) { closePopup(); showIncoming(); }
  }
}

function onChallenge(c: Challenge) {
  if (c.status !== 'pending' || incoming.some(x => x.id === c.id)) return;
  incoming.push(c);
  if (!friends?.some(f => f.user_id === c.from_user)) refreshFriends(false);
  showIncoming();
}

/** Affiche le prochain défi reçu encore valable (jamais pendant une partie). */
function showIncoming() {
  if (screen === 'game' || queueMode || outgoing || shownIncoming) return;
  while (incoming.length && Date.parse(incoming[0].expires_at) < Date.now()) incoming.shift();
  const c = incoming[0];
  if (!c) return;
  shownIncoming = c.id;
  const name = friends?.find(f => f.user_id === c.from_user)?.username ?? t('ch.someone');
  const d = currentDeck();
  sfx.trap();
  popup.hidden = false;
  popup.innerHTML = `<div class="panel challenge incoming"><h2>${t('ch.incoming', { name: esc(name) })}</h2>
    <p>${d ? t('ch.deck', { deck: esc(deckLabel(d)) }) : t('ch.noDeck')}</p><p class="hint">${t('ch.friendly')}</p>
    <div class="row"><button class="btn ghost" data-chno="${c.id}">${t('ch.decline')}</button>
    <button class="btn play" data-chyes="${c.id}" ${d ? '' : 'disabled'}>${t('ch.accept')}</button></div></div>`;
}

async function answerChallenge(id: string, accept: boolean) {
  const d = currentDeck();
  const i = incoming.findIndex(x => x.id === id);
  if (i >= 0) incoming.splice(i, 1);
  closePopup();
  try {
    const r = await challengeRespond(id, accept, d?.hero, d?.cards);
    if (accept && r.match_id) return launchOnline(r.match_id);
    if (accept && r.status === 'expired') toastMsg(t('ch.expired'));
  } catch (e) { if (accept) toastMsg(errText(e)); }
  showIncoming();
}

popup.addEventListener('click', e => {
  const el = e.target as HTMLElement;
  const q = (s: string) => el.closest<HTMLElement>(s);
  if (q('#chCancel') && outgoing) { void challengeCancel(outgoing.id).catch(() => { /* rien */ }); sfx.click(); closePopup(); }
  else if (q('[data-chyes]')) { sfx.lock(); void answerChallenge(q('[data-chyes]')!.dataset.chyes!, true); }
  else if (q('[data-chno]')) { sfx.click(); void answerChallenge(q('[data-chno]')!.dataset.chno!, false); }
});

/** Petit message en haut de l'écran (erreurs, refus…). */
function toastMsg(msg: string) {
  let el = document.getElementById('notice');
  if (!el) { el = document.createElement('div'); el.id = 'notice'; document.getElementById('wrap')!.appendChild(el); }
  el.innerHTML = msg;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
}

// ---- filet de sécurité : signe de vie, et défis relus même si le temps réel ne passe pas

let lastBeat = 0;
let lastFriends = 0;
let ticking = false;
async function socialTick() {
  const me = myId();
  if (!isOnline() || !me || ticking || document.hidden) return;
  ticking = true;
  try {
    const now = Date.now();
    // Un signe de vie raté ne doit pas empêcher de voir les défis : on l'ignore.
    if (now - lastBeat > 30_000) { lastBeat = now; await heartbeat().catch(() => undefined); }
    if (screen === 'friends' && now - lastFriends > 15_000) { lastFriends = now; refreshFriends(); }
    if (outgoing) {
      const c = await challengeState(outgoing.id);
      if (c && c.status !== 'pending') onChallengeUpdate(c);
    } else if (screen !== 'game' && !queueMode) {
      const list = await pendingChallenges(me);
      // Défis annulés par l'autre entre-temps : on les retire.
      for (let i = incoming.length - 1; i >= 0; i--) {
        if (!list.some(c => c.id === incoming[i].id)) {
          const gone = incoming.splice(i, 1)[0];
          if (shownIncoming === gone.id) closePopup();
        }
      }
      list.reverse().forEach(onChallenge);
      showIncoming();
    }
  } catch { /* réseau : on réessaiera au prochain tour */ }
  ticking = false;
}
window.setInterval(() => void socialTick(), 5000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastBeat = 0; void socialTick(); } });

// ---- démarrage : session enregistrée, temps réel, partie à reprendre

function onAccount() {
  const me = myId();
  if (isOnline() && me) {
    startSocial(me, {
      onChallenge, onChallengeUpdate,
      onFriendsChange: () => refreshFriends(),
      onPresence: () => { if (screen === 'friends') friendsScreen(); },
    });
    refreshFriends(false);
    refreshMyRank();
    lastBeat = 0;
    void socialTick();
    void pendingChallenges(me).then(list => list.forEach(onChallenge)).catch(() => { /* rien */ });
  } else {
    stopSocial();
    friends = null;
    myRank = null;
  }
}
onAccountChange(onAccount);
void initAccount().then(async () => {
  if (!isOnline()) return;
  // Partie en cours (onglet fermé, coupure…) : on la reprend.
  try {
    const r = await myRanked();
    myRank = r;
    if (r.active_match && screen !== 'game') { toastMsg(t('net.resume')); void launchOnline(r.active_match); }
  } catch { /* hors ligne */ }
});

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
    <div class="set-row"><span>${t('set.lang')}</span>
      <div class="langs">${LANGS.map(l => `<button class="fchip ${l === getLang() ? 'on' : ''}" data-lang="${l}" lang="${l}">${langName(l)}</button>`).join('')}</div></div>
    <p class="hint">${t('set.inGame')}</p>
    <div class="row set-actions"><button class="btn danger" id="setForfeit" ${tutoMode ? '' : 'disabled'}>${tutoMode ? t('g.quitTuto') : `${t('g.forfeit')} <b class="ffn">2</b>`}</button>
    <button class="btn play" id="setClose">${t('set.resume')}</button></div></div>`;
  if (tutoMode) return;
  // Comme avant : le bouton Abandonner ne s'arme qu'après un petit compte à rebours.
  let n = 2;
  clearInterval(ffTimer);
  ffTimer = window.setInterval(() => {
    const b = overlay.querySelector<HTMLButtonElement>('#setForfeit');
    if (!b) { clearInterval(ffTimer); return; }
    n--;
    if (n > 0) { b.querySelector('.ffn')!.textContent = String(n); sfx.tick(); }
    else { clearInterval(ffTimer); b.disabled = false; b.textContent = t('ff.yesArmed'); b.classList.add('armed'); sfx.trap(); }
  }, 1000);
}

// ------------------------------------------------------------ entrées

function go(to: string) {
  sfx.click();
  if (to === 'title') title();
  else if (to === 'menu') menu();
  else if (to === 'play') play();
  else if (to === 'collection') collection();
  else if (to === 'shop') shop();
  else if (to === 'ranked') { loadBoard(); ranked(); }
  else if (to === 'account') { authMsg = ''; accountScreen(); }
  else if (to === 'friends') { friendsNote = ''; removing = ''; refreshFriends(); friendsScreen(); }
  else if (to === 'ranked-ladder') ranked('ladder');
  else if (to === 'settings') settings();
  else if (to === 'profile') profileScreen();
  else if (to === 'tuto') launchTuto();
  else if (to === 'builder-back') leaveBuilder();
}

// Survol d'un achat trop cher : petit son de refus (la secousse est en CSS), pas plus d'un par bouton survolé.
let poorHover: Element | null = null;
overlay.addEventListener('pointerover', e => {
  const b = (e.target as HTMLElement).closest('[data-poor]');
  if (b && b !== poorHover) sfx.nope();
  poorHover = b;
});

overlay.addEventListener('click', e => {
  const el = e.target as HTMLElement;
  const q = (s: string) => el.closest<HTMLElement>(s);
  if (screen === 'title') { enterFromTitle(); return; }
  const btn = q('[data-go]'), pick = q('[data-pick]'), edit = q('[data-edit]'), dif = q('[data-diff]');
  const tab = q('[data-tab]'), kind = q('[data-kind]'), ch = q('[data-chero]'), nh = q('[data-newhero]');
  const add = q('[data-add]'), rem = q('[data-remove]');
  const eq = q('[data-equip]');
  if (eq) {
    const id = overlay.querySelector<HTMLElement>('.zoom')!.dataset.card!;
    collectionState = { ...collectionState, equip: { ...collectionState.equip, [id]: eq.dataset.equip as Finish } };
    saveCollection(collectionState);
    sfx.lock();
    if (screen === 'collection') collection('cards');
    openZoom(id, true);
    return;
  }
  if (q('.zoom')) { if (!q('.zoom .card') && !q('.fin-pick')) closeZoom(); return; }
  const zc = q('[data-zoom]');
  if (zc) { openZoom(zc.dataset.zoom!, zc.dataset.fin === '1'); return; }
  if (q('[data-poor]')) { denyBuy(q('[data-poor]')!); return; }
  if (q('[data-stab]')) { shopTab = q('[data-stab]')!.dataset.stab as ShopTab; sfx.click(); shop(); return; }
  if (q('#devCash')) { devCash(); return; } // DEV_CASH
  if (q('[data-buypack]')) { sfx.lock(); void buyPack(q('[data-buypack]')!.dataset.buypack as PackId); return; }
  if (q('[data-packhero]')) { packHero = q('[data-packhero]')!.dataset.packhero as HeroId; sfx.click(); shop(); return; }
  if (q('[data-buyfin]')) { const [id, f] = q('[data-buyfin]')!.dataset.buyfin!.split(':'); buyFinish(id, f as Finish); return; }
  if (q('#ffNo') || q('#setClose')) { sfx.click(); closeForfeit(); return; }
  if (q('#setForfeit')) {
    if ((q('#setForfeit') as HTMLButtonElement).disabled) return;
    closeForfeit();
    if (tutoMode) menu(); else view?.forfeit();
    return;
  }
  if (q('#ffYes')) { if (!(q('#ffYes') as HTMLButtonElement).disabled) { closeForfeit(); view?.forfeit(); } return; }
  const rtab = q('[data-rtab]');
  if (rtab) { sfx.click(); if (rtab.dataset.rtab === 'board') loadBoard(); ranked(rtab.dataset.rtab as 'board' | 'ladder'); return; }
  // ---- en ligne
  if (q('#accSwitch')) { authMode = authMode === 'login' ? 'signup' : 'login'; authMsg = ''; sfx.click(); accountScreen(); return; }
  if (q('#accLogout')) { sfx.click(); void signOut().then(() => { authMode = 'login'; menu(); }); return; }
  if (q('#accGo') || q('#accName-ok')) { sfx.lock(); void submitAccount(); return; }
  if (q('#qCancel')) { sfx.click(); stopQueue(); play(); return; }
  if (q('[data-queue]')) { sfx.lock(); void startQueue(q('[data-queue]')!.dataset.queue as QueueMode); return; }
  if (q('[data-challenge]')) { const b = q('[data-challenge]')!; sfx.click(); void sendChallenge(b.dataset.challenge!, b.dataset.name ?? ''); return; }
  if (q('#friendAdd')) { sfx.click(); void addFriend(); return; }
  if (q('[data-faccept]')) { void friendAction(() => friendRespond(q('[data-faccept]')!.dataset.faccept!, true)); return; }
  if (q('[data-fdecline]')) { void friendAction(() => friendRespond(q('[data-fdecline]')!.dataset.fdecline!, false)); return; }
  if (q('[data-unfriend]')) {
    const id = q('[data-unfriend]')!.dataset.unfriend!;
    const isFriend = friends?.some(f => f.user_id === id && f.relation === 'friend');
    if (isFriend && removing !== id) { removing = id; sfx.click(); friendsScreen(); return; }
    void friendAction(() => friendRemove(id));
    return;
  }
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
  else if (q('[data-avatar]')) { const [hero, skin] = q('[data-avatar]')!.dataset.avatar!.split(':'); profile.avatar = { hero: hero as HeroId, skin: skin || undefined }; saveProfile(profile); syncCosmetics(); sfx.select(); profileScreen(); }
  else if (q('[data-title]')) { profile.title = q('[data-title]')!.dataset.title!; saveProfile(profile); syncCosmetics(); sfx.select(); profileScreen(); }
  else if (q('[data-frame]')) { profile.frame = q('[data-frame]')!.dataset.frame!; saveProfile(profile); syncCosmetics(); sfx.select(); profileScreen(); }
  else if (q('[data-lang]')) { setLang(q('[data-lang]')!.dataset.lang as Lang); sfx.click(); if (screen === 'game') { overlay.hidden = true; gameSettings(); } else settings(); }
  else if (q('[data-view]')) { setView(q('[data-view]')!.dataset.view as ViewMode); sfx.click(); settings(); }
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

/** Avatar, contour et titre visibles par les autres joueurs. */
function syncCosmetics() {
  void pushCosmetics({ hero: profile.avatar.hero, skin: profile.avatar.skin, frame: shownFrame(profile), title: shownTitle(profile) }).catch(() => { /* hors ligne */ });
}

// Entrée dans un champ : valide le formulaire (connexion, ajout d'ami).
overlay.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || (e.target as HTMLElement).tagName !== 'INPUT') return;
  const b = overlay.querySelector<HTMLButtonElement>('[data-submit]');
  if (b && !b.disabled) { e.preventDefault(); b.click(); }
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
  else if (screen === 'queue') { stopQueue(); play(); }
  else if (screen === 'play' || screen === 'collection' || screen === 'shop' || screen === 'ranked' || screen === 'profile' || screen === 'settings'
    || screen === 'account' || screen === 'friends') go('menu');
});

// ------------------------------------------------------------ zoom d'une carte de la collection

function openZoom(id: string, finishes = false) {
  closeZoom();
  sfx.select();
  const kws = cardKeywords(id);
  const cur = shownFinish(collectionState, id);
  const el = document.createElement('div');
  el.className = 'zoom';
  el.dataset.card = id;
  const picker = finishes ? `<div class="fin-pick"><small>${t('col.equip')}</small><div>${FINISHES.filter(f => f.id !== 'full' || canBeFull(id)).map(f => {
    const own = hasFinish(collectionState, id, f.id);
    return `<button class="fin-${f.id} ${f.id === cur ? 'on' : ''}" ${own ? `data-equip="${f.id}"` : `disabled title="${t('col.locked')}"`}>${own ? t(`fin.${f.id}`) : '?'}</button>`;
  }).join('')}</div></div>` : '';
  el.innerHTML = `<div class="zoom-card">${cardHTML(id, `big zoomed ${finishes ? `f-${cur}` : ''}`)}
    ${kws.length ? `<aside class="kwtip">${kws.map(k => `<p><b>${k}</b>${keywords()[k]}</p>`).join('')}</aside>` : ''}</div>
    ${picker}<p class="zoom-hint">${t('zoom.close')}</p>`;
  overlay.appendChild(el);
}
function closeZoom() { overlay.querySelector('.zoom')?.remove(); }

title();
