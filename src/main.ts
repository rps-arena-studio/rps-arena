import './style.css';
import type { Difficulty } from './engine/ai';
import { deckProblems } from './engine/engine';
import { CARDS, HEROES } from './engine/data';
import { RULES, SYM_NAME, type CardKind, type HeroId, type Sym } from './engine/types';
import { canAdd, copies, HERO_IDS, isValid, loadDecks, newDeckId, poolFor, saveDecks, type SavedDeck } from './ui/decks';
import { isMuted, setMuted, setSfxVolume, sfx } from './ui/audio';
import { setMusicMuted, setMusicVolume, setTrack } from './ui/music';
import { startBackground } from './ui/background';
import { cardHTML, cardKeywords, GameView, KEYWORDS, type MatchResult } from './ui/game';
import { TUTORIAL } from './ui/tutorial';
import { CARD_ICON, HERO_ICON, ICON_SOUND_OFF, ICON_SOUND_ON, SYM_ICON } from './ui/icons';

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
const KIND_NAME: Record<CardKind, string> = { unit: 'Unités', spell: 'Sorts', trap: 'Pièges', relic: 'Reliques' };
const DIFFS: Difficulty[] = ['facile', 'normal', 'difficile'];

type Screen = 'title' | 'menu' | 'play' | 'collection' | 'builder' | 'shop' | 'settings' | 'game' | 'end';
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

const back = (to = 'menu') => `<button class="btn ghost backbtn" data-go="${to}">← Retour</button>`;
const soon = `<span class="soon">bientôt</span>`;

// ------------------------------------------------------------ écran titre

function title() {
  clearGame();
  show('title', `<div class="title-screen">
    <h1 class="logo big"><span class="l-R">Pierre</span><span class="l-P">Feuille</span><span class="l-S">Ciseaux</span></h1>
    <div class="arena">ARENA</div>
    <p class="press">Appuie sur une touche</p>
    <p class="ver">Prototype v0.1</p>
  </div>`);
}

// ------------------------------------------------------------ menu principal

function menu() {
  clearGame();
  show('menu', `<div class="mainmenu">
    <h1 class="logo"><span class="l-R">Pierre</span><span class="l-P">Feuille</span><span class="l-S">Ciseaux</span><small>ARENA</small></h1>
    <div class="blades">
      <button class="blade sym-R main" data-go="play"><i>${SYM_ICON.R}</i><b>Jouer</b><span>Choisis ton deck et ton mode</span></button>
      <button class="blade sym-P" data-go="collection"><i>${SYM_ICON.P}</i><b>Collection</b><span>Cartes et decks</span></button>
      <button class="blade sym-S" data-go="shop"><i>${SYM_ICON.S}</i><b>Boutique</b><span>Paquets de cartes</span>${soon}</button>
    </div>
    <div class="row">
      <button class="btn play" data-go="tuto">Tutoriel</button>
      <button class="btn ghost" data-go="settings">Paramètres</button>
      <button class="btn ghost iconbtn" id="mute" title="${isMuted() ? 'Activer le son' : 'Couper le son'}" aria-label="${isMuted() ? 'Activer le son' : 'Couper le son'}">${isMuted() ? ICON_SOUND_OFF : ICON_SOUND_ON}</button>
      <button class="btn ghost" data-go="title">Écran titre</button>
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
    <div class="dt-pic">${HERO_ICON[d.hero]}</div>
    <div class="dt-info"><b>${esc(d.name)}</b><span>${HEROES[d.hero].name} · ${d.cards.length}/${RULES.deckSize}${ok ? '' : ' · incomplet'}</span>
    <div class="pips">${symPips(d.cards)}</div></div></button>`;
}

function play() {
  const cur = currentDeck();
  show('play', `<div class="screen play-screen">
    <header>${back()}<h2>Jouer</h2></header>
    <div class="cols">
      <section class="pickdeck">
        <h3>1. Ton deck</h3>
        <div class="decklist">${decks.map(d => deckTile(d, d.id === cur?.id, isValid(d) ? `data-pick="${d.id}"` : `data-edit="${d.id}" title="Deck incomplet : clique pour le terminer"`)).join('')}</div>
        <button class="btn ghost" data-go="collection">Gérer mes decks</button>
      </section>
      <section class="modes">
        <h3>2. Le mode</h3>
        <div class="mode on sym-P">
          <div class="m-head"><b>Contre l'IA</b><span>Entraîne ta lecture contre un bot.</span></div>
          <div class="diff">${DIFFS.map(x => `<button data-diff="${x}" class="${x === diff ? 'on' : ''}">${x}</button>`).join('')}</div>
          <button class="btn play" id="launch" ${cur ? '' : 'disabled'}>Lancer</button>
        </div>
        <div class="mode off"><div class="m-head"><b>Partie rapide</b><span>Contre un joueur, sans enjeu.</span></div>${soon}</div>
        <div class="mode off"><div class="m-head"><b>Classé</b><span>Grimpe les rangs, saison après saison.</span></div>${soon}</div>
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
  view = new GameView(stage, d.hero, foe, diff, h => bg.setHeat(h), end, d.cards);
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
    <h2>Tutoriel terminé</h2>
    <p>Tu connais les bases : symboles, unités, cartes, pièges, ultime et chrono.</p>
    <div class="row"><button class="btn play" data-go="play">Jouer contre le bot</button><button class="btn ghost" data-menu>Menu</button></div>
  </div>`;
}

// ------------------------------------------------------------ collection

function collection(tab: 'cards' | 'decks' = 'cards') {
  const cards = Object.values(CARDS)
    .filter(c => (colKind === 'all' || c.kind === colKind) && (colHero === 'all' || !c.hero || c.hero === colHero))
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  const chip = (attr: string, on: boolean, label: string) => `<button class="fchip ${on ? 'on' : ''}" ${attr}>${label}</button>`;
  const body = tab === 'cards'
    ? `<div class="filters">
        ${chip('data-kind="all"', colKind === 'all', 'Tout')}${(Object.keys(KIND_NAME) as CardKind[]).map(k => chip(`data-kind="${k}"`, colKind === k, KIND_NAME[k])).join('')}
        <i class="sep"></i>
        ${chip('data-chero="all"', colHero === 'all', 'Tous héros')}${HERO_IDS.map(h => chip(`data-chero="${h}"`, colHero === h, HEROES[h].name)).join('')}
      </div>
      <div class="colgrid">${cards.map(c => cardHTML(c.id, c.hero ? 'hero-card' : '', `data-zoom="${c.id}"`)).join('') || '<p class="hint">Aucune carte.</p>'}</div>
      <p class="hint">${Object.keys(CARDS).length} cartes. Les paquets arriveront avec la boutique : pour l'instant tout est débloqué.</p>`
    : `<div class="decklist wide">${decks.map(d => deckTile(d, false, `data-edit="${d.id}"`)).join('')}
        <button class="decktile newdeck" data-newdeck><div class="dt-pic">+</div><div class="dt-info"><b>Nouveau deck</b><span>Choisis un héros</span></div></button></div>`;
  show('collection', `<div class="screen collection-screen">
    <header>${back()}<h2>Collection</h2>
      <nav class="tabs"><button class="${tab === 'cards' ? 'on' : ''}" data-tab="cards">Cartes</button><button class="${tab === 'decks' ? 'on' : ''}" data-tab="decks">Mes decks</button></nav>
    </header>${body}</div>`);
}

function heroPick() {
  show('collection', `<div class="panel heropick"><h2>Nouveau deck : quel héros ?</h2>
    <div class="heroes">${HERO_IDS.map(id => {
      const h = HEROES[id];
      return `<button class="herocard tilt sym-${h.sym}" data-newhero="${id}">
        <div class="face"><div class="hportrait">${HERO_ICON[id]}</div>
        <h2>${h.name}</h2><div class="haff">${SYM_ICON[h.sym]} ${SYM_NAME[h.sym]} · ${h.hp} PV</div>
        <p>${h.passive}</p><p class="hult"><b>${h.ultName}</b> : ${h.ultText}</p></div></button>`;
    }).join('')}</div>
    <button class="btn ghost" data-tab="decks">Annuler</button></div>`);
}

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
  const unique = [...new Set(d.cards)].sort((a, b) => CARDS[a].cost - CARDS[b].cost || CARDS[a].name.localeCompare(CARDS[b].name));
  const curve = [1, 2, 3, 4, 5].map(c => d.cards.filter(id => Math.min(5, CARDS[id].cost) === c).length);
  const maxC = Math.max(4, ...curve);
  const slots = Array.from({ length: RULES.deckSize }, (_, i) => `<i class="${i < d.cards.length ? 'full' : ''}"></i>`).join('');
  const exists = decks.some(x => x.id === d.id);
  show('builder', `<div class="screen builder sym-${h.sym}">
    <header>${back('builder-back')}<h2>Atelier</h2><span class="b-herolabel">${SYM_ICON[h.sym]}${h.name}</span></header>
    <div class="b-cols">
      <section class="b-pool">
        <p class="hint">Glisse une carte dans ton deck, ou clique-la (${RULES.maxCopies} exemplaires max). Clic droit ou glisser hors du deck pour retirer.</p>
        <div class="poolgrid">${pool.map(c => {
          const n = copies(d.cards, c.id);
          return `<div class="poolcard ${n ? 'has' : ''} ${canAdd(d, c.id) ? '' : 'maxed'}" data-add="${c.id}" draggable="${canAdd(d, c.id)}">
            ${cardHTML(c.id, c.hero ? 'hero-card' : '')}<span class="ncopies">${n}/${RULES.maxCopies}</span></div>`;
        }).join('')}</div>
      </section>
      <aside class="b-deck" data-drop><div class="b-preview" hidden></div>
        <div class="b-hero"><div class="dt-pic">${HERO_ICON[d.hero]}</div>
          <input id="deckname" maxlength="24" value="${esc(d.name)}" aria-label="Nom du deck" /></div>
        <div class="slots" title="${d.cards.length} / ${RULES.deckSize} cartes">${slots}<b>${d.cards.length}/${RULES.deckSize}</b></div>
        <ul class="b-list">${unique.map(id => {
          const c = CARDS[id];
          return `<li class="k-${c.kind} ${c.unit?.sym ? 'sym-' + c.unit.sym : ''}" data-remove="${id}" draggable="true">
            <span class="lc">${c.cost}</span><span class="li">${CARD_ICON[id] ?? ''}</span><span class="ln">${esc(c.name)}</span><span class="lx">×${copies(d.cards, id)}</span></li>`;
        }).join('') || '<li class="empty">Deck vide : pioche dans les cartes à gauche.</li>'}</ul>
        <div class="b-stats">
          <div class="curve"><small>Énergie</small>${curve.map((n, i) => `<div><i style="height:${(n / maxC) * 100}%"></i><b>${n}</b><span>${i + 1}${i === 4 ? '+' : ''}</span></div>`).join('')}</div>
          <div class="reveal"><small>Unités par symbole</small><div class="pips">${symPips(d.cards)}</div>
            <p>Ton plateau est public : il annonce tes symboles préférés.</p></div>
        </div>
        <p class="problems ${problems.length ? 'bad' : ''}">${problems.length ? esc(problems[0]) : 'Deck prêt à jouer.'}</p>
        <div class="row tight">
          <button class="btn play" id="savedeck" ${problems.length ? 'disabled' : ''}>Enregistrer</button>
          ${exists && decks.length > 1 ? '<button class="btn ghost danger" id="deldeck">Supprimer</button>' : ''}
        </div>
      </aside>
    </div></div>`);
}

function saveDraft() {
  if (!draft || deckProblems(draft.hero, draft.cards).length) return;
  draft.name = draft.name.trim() || `Deck ${HEROES[draft.hero].name}`;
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
  show('shop', `<div class="screen shop-screen"><header>${back()}<h2>Boutique</h2></header>
    <div class="shop-soon"><div class="crate">?</div><h3>Bientôt</h3>
    <p>Ici tu ouvriras des paquets de cartes. Rien n'est à vendre pour l'instant : toutes les cartes sont débloquées.</p></div></div>`);
}

const volSlider = (id: string, label: string, v: number) => `<label class="set-row"><span>${label}</span>
  <input type="range" id="${id}" min="0" max="100" step="5" value="${v}"><b id="${id}-v">${v} %</b></label>`;

function settings() {
  const slider = volSlider;
  show('settings', `<div class="panel settings">
    <h2>Paramètres</h2>
    ${slider('vol-sfx', 'Effets sonores', sfxPct)}
    ${slider('vol-music', 'Musique', musicPct)}
    <p class="hint">Réglages enregistrés sur cet appareil.</p>
    <button class="btn play" data-back>OK</button></div>`);
}

function end(r: MatchResult) {
  const won = r.winner === 0;
  const record = JSON.parse(store.get('record') || '{"w":0,"l":0}');
  if (r.winner !== 'draw') { won ? record.w++ : record.l++; store.set('record', JSON.stringify(record)); }
  won ? sfx.win() : sfx.lose();
  const s = r.stats;
  const total = Math.max(1, s.syms.R + s.syms.P + s.syms.S);
  setTimeout(() => {
    screen = 'end';
    overlay.hidden = false;
    overlay.innerHTML = `<div class="panel end ${won ? 'won' : r.winner === 'draw' ? 'draw' : 'lost'}">
      <h2>${won ? 'Victoire' : r.winner === 'draw' ? 'Égalité parfaite' : r.forfeit ? 'Abandon' : 'Défaite'}</h2>
      <p>${HEROES[r.hero].name} contre ${HEROES[r.foe].name} · ${r.forfeit ? `abandon à la manche ${r.rounds}` : r.timeout ? 'fin du chrono, aux PV' : `KO à la manche ${r.rounds}, ${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')} de jeu`}</p>
      <div class="stats">
        <div><b>${s.wins}</b><span>duels gagnés</span></div>
        <div><b>${s.ties}</b><span>égalités</span></div>
        <div><b>${s.losses}</b><span>duels perdus</span></div>
        <div><b>${s.dealt}</b><span>dégâts infligés</span></div>
      </div>
      <h3>Tes symboles</h3>
      ${(['R', 'P', 'S'] as const).map(k => `<div class="bar sym-${k}"><span>${SYM_NAME[k]}</span><i style="width:${(s.syms[k] / total) * 100}%"></i><b>${Math.round((s.syms[k] / total) * 100)}%</b></div>`).join('')}
      <p class="hint">Un joueur qui lit ces barres saura quoi contrer. Varier, c'est survivre.</p>
      <div class="row"><button class="btn play" id="again">Rejouer</button><button class="btn ghost" data-menu>Menu</button></div>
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
    <h2>Voulez-vous vraiment abandonner ?</h2>
    <p>La partie compte comme une défaite. Le chrono continue pendant que tu réfléchis.</p>
    <div class="row"><button class="btn ghost" id="ffNo">Non, je reste</button>
    <button class="btn danger" id="ffYes" disabled>Oui <b class="ffn">2</b></button></div></div>`;
  let n = 2;
  clearInterval(ffTimer);
  ffTimer = window.setInterval(() => {
    const yes = overlay.querySelector<HTMLButtonElement>('#ffYes');
    if (!yes) { clearInterval(ffTimer); return; }
    n--;
    if (n > 0) { yes.querySelector('.ffn')!.textContent = String(n); sfx.tick(); }
    else { clearInterval(ffTimer); yes.disabled = false; yes.textContent = 'Oui, abandonner'; yes.classList.add('armed'); sfx.trap(); }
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
    <h2>Paramètres</h2>
    ${volSlider('vol-sfx', 'Effets sonores', sfxPct)}
    ${volSlider('vol-music', 'Musique', musicPct)}
    <p class="hint">Le chrono continue pendant ce temps.</p>
    <button class="btn play" id="setClose">Reprendre</button></div>`;
}

// ------------------------------------------------------------ entrées

function go(to: string) {
  sfx.click();
  if (to === 'title') title();
  else if (to === 'menu') menu();
  else if (to === 'play') play();
  else if (to === 'collection') collection();
  else if (to === 'shop') shop();
  else if (to === 'settings') settings();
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
  if (btn) go(btn.dataset.go!);
  else if (pick) { deckId = pick.dataset.pick!; store.set('deck', deckId); sfx.select(); play(); }
  else if (edit) { const d = decks.find(x => x.id === edit.dataset.edit); if (d) { sfx.click(); openBuilder(d, screen); } }
  else if (dif) { diff = dif.dataset.diff as Difficulty; store.set('diff', diff); sfx.click(); play(); }
  else if (q('#launch')) { sfx.lock(); launch(); }
  else if (tab) { sfx.click(); collection(tab.dataset.tab as 'cards' | 'decks'); }
  else if (kind) { colKind = kind.dataset.kind as CardKind | 'all'; sfx.click(); collection('cards'); }
  else if (ch) { colHero = ch.dataset.chero as HeroId | 'all'; sfx.click(); collection('cards'); }
  else if (q('[data-newdeck]')) { sfx.click(); heroPick(); }
  else if (nh) { const hero = nh.dataset.newhero as HeroId; sfx.select(); openBuilder({ id: newDeckId(), name: "Nouveau deck", hero, cards: [] }, 'collection'); }
  else if (add && draft) { const id = add.dataset.add!; if (canAdd(draft, id)) { draft.cards.push(id); sfx.select(); builder(); } }
  else if (rem && draft) { const i = draft.cards.indexOf(rem.dataset.remove!); if (i >= 0) { draft.cards.splice(i, 1); sfx.click(); builder(); } }
  else if (q('#savedeck')) saveDraft();
  else if (q('#deldeck') && draft) {
    decks = decks.filter(x => x.id !== draft!.id);
    saveDecks(decks);
    sfx.click(); leaveBuilder();
  }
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
  else if (screen === 'play' || screen === 'collection' || screen === 'shop' || screen === 'settings') go('menu');
});

// ------------------------------------------------------------ zoom d'une carte de la collection

function openZoom(id: string) {
  closeZoom();
  sfx.select();
  const kws = cardKeywords(id);
  const el = document.createElement('div');
  el.className = 'zoom';
  el.innerHTML = `<div class="zoom-card">${cardHTML(id, 'big zoomed')}
    ${kws.length ? `<aside class="kwtip">${kws.map(k => `<p><b>${k}</b>${KEYWORDS[k]}</p>`).join('')}</aside>` : ''}</div>
    <p class="zoom-hint">Clique à côté ou Échap pour fermer</p>`;
  overlay.appendChild(el);
}
function closeZoom() { overlay.querySelector('.zoom')?.remove(); }

title();
