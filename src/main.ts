import './style.css';
import type { Difficulty } from './engine/ai';
import { CARDS, HEROES } from './engine/data';
import { SYM_NAME, type HeroId } from './engine/types';
import { isMuted, setMuted, sfx } from './ui/audio';
import { startBackground } from './ui/background';
import { cardHTML, GameView, type MatchResult } from './ui/game';
import { HERO_ICON, SYM_ICON } from './ui/icons';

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

let hero: HeroId = (store.get('hero') as HeroId) || 'colosse';
let diff: Difficulty = (store.get('diff') as Difficulty) || 'normal';
let view: GameView | null = null;
const HERO_IDS: HeroId[] = ['colosse', 'assassin', 'druide'];

function menu() {
  view?.destroy();
  view = null;
  stage.innerHTML = '';
  stage.classList.remove('deciding');
  const record = JSON.parse(store.get('record') || '{"w":0,"l":0}');
  overlay.hidden = false;
  overlay.innerHTML = `
    <div class="menu">
      <h1 class="logo"><span class="l-R">Pierre</span><span class="l-P">Feuille</span><span class="l-S">Ciseaux</span><small>ARENA</small></h1>
      <p class="tag">Duel de lecture en temps réel. Prototype v0.1 contre un bot.</p>
      <div class="heroes">
        ${HERO_IDS.map(id => {
          const h = HEROES[id];
          return `<button class="herocard tilt sym-${h.sym} ${id === hero ? 'picked' : ''}" data-hero="${id}">
            <div class="face"><div class="hportrait">${HERO_ICON[id]}</div>
            <h2>${h.name}</h2><div class="haff">${SYM_ICON[h.sym]} ${SYM_NAME[h.sym]} · ${h.hp} PV</div>
            <p>${h.passive}</p><p class="hult"><b>${h.ultName}</b> : ${h.ultText}</p></div></button>`;
        }).join('')}
      </div>
      <div class="row">
        <div class="diff">${(['facile', 'normal', 'difficile'] as Difficulty[]).map(d => `<button data-diff="${d}" class="${d === diff ? 'on' : ''}">${d}</button>`).join('')}</div>
        <button class="btn play" id="play">Jouer</button>
        <button class="btn ghost" id="arena" title="Nouvelle interface dessinée, en test">Arène (bêta)</button>
        <button class="btn ghost" id="rules">Règles</button>
        <button class="btn ghost" id="deck">Deck</button>
        <button class="btn ghost" id="mute">${isMuted() ? 'Son coupé' : 'Son activé'}</button>
      </div>
      <p class="record">Bilan : ${record.w} victoires · ${record.l} défaites</p>
    </div>`;
}

function rules() {
  overlay.innerHTML = `<div class="panel rules">
    <h2>Les règles en 30 secondes</h2>
    <ol>
      <li><b>Avant le combat</b> : tu vois le héros adverse, puis tu peux remplacer les cartes de ta main de départ (elles repartent dans le deck). Ensuite 3, 2, 1, Fight!</li>
      <li><b>Une partie = 3:00 = 15 manches de 12 s.</b> Pendant 9 s, choisis en secret un symbole (1, 2, 3), une cible (clique un ennemi) et au plus une carte. Pas de bouton Valider : tu peux changer d'avis jusqu'au bout, puis tout est révélé des deux côtés.</li>
      <li><b>Pierre bat Ciseaux, Ciseaux bat Feuille, Feuille bat Pierre.</b> Le gagnant inflige 5 dégâts à sa cible, +2 si c'est le symbole de son héros.</li>
      <li><b>Égalité</b> : pas de dégâts, mais l'ultime se charge plus vite et certaines cartes en profitent (Feinte, Sève du Druide).</li>
      <li><b>Unités</b> (3 max) : chacune a un symbole et se déclenche quand tu gagnes avec ce symbole (Résonance). Ton plateau est public : il révèle ce que tu as envie de jouer.</li>
      <li><b>Énergie</b> : 2 au départ, +1 par manche, max 5. Une carte par manche, une pioche par manche. Deck vide : tes sorts joués sont remélangés. Les pièges posent un symbole secret qui punit l'adversaire.</li>
      <li><b>Ultime</b> : l'anneau autour de ton portrait (victoire +20, défaite +10, égalité +15, unité tuée +10). Plein : clique ton portrait ou touche U.</li>
      <li><b>Mort subite</b> sur les 3 dernières manches : dégâts ×1,5 puis +10 % par manche, soins divisés par 2. <b>À 0:00</b> sans KO, le héros qui a le moins de PV perd (match nul à égalité).</li>
    </ol>
    <p class="hint">Les derniers symboles de l'adversaire sont affichés à côté de son portrait : c'est là que se gagne la partie.</p>
    <button class="btn play" data-back>Compris</button></div>`;
}

function deck() {
  const h = HEROES[hero];
  overlay.innerHTML = `<div class="panel deckview"><h2>Deck de ${h.name} (12 cartes)</h2>
    <div class="deckgrid">${h.deck.map(id => cardHTML(id, CARDS[id].hero ? 'hero-card' : '')).join('')}</div>
    <button class="btn play" data-back>Retour</button></div>`;
}

function start() {
  overlay.hidden = true;
  overlay.innerHTML = '';
  const others = HERO_IDS.filter(h => h !== hero);
  const foe = Math.random() < 0.25 ? hero : others[Math.floor(Math.random() * others.length)];
  view = new GameView(stage, hero, foe, diff, h => bg.setHeat(h), end);
  void view.start();
}

function end(r: MatchResult) {
  const won = r.winner === 0;
  const record = JSON.parse(store.get('record') || '{"w":0,"l":0}');
  if (r.winner !== 'draw') { won ? record.w++ : record.l++; store.set('record', JSON.stringify(record)); }
  won ? sfx.win() : sfx.lose();
  const s = r.stats;
  const total = Math.max(1, s.syms.R + s.syms.P + s.syms.S);
  setTimeout(() => {
    overlay.hidden = false;
    overlay.innerHTML = `<div class="panel end ${won ? 'won' : r.winner === 'draw' ? 'draw' : 'lost'}">
      <h2>${won ? 'Victoire' : r.winner === 'draw' ? 'Égalité parfaite' : 'Défaite'}</h2>
      <p>${HEROES[r.hero].name} contre ${HEROES[r.foe].name} · ${r.timeout ? 'fin du chrono, aux PV' : `KO à la manche ${r.rounds}, ${Math.floor(r.seconds / 60)}:${String(r.seconds % 60).padStart(2, '0')} de jeu`}</p>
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

overlay.addEventListener('click', e => {
  const el = e.target as HTMLElement;
  const h = el.closest<HTMLElement>('[data-hero]');
  const d = el.closest<HTMLElement>('[data-diff]');
  if (h) { hero = h.dataset.hero as HeroId; store.set('hero', hero); sfx.select(); menu(); }
  else if (d) { diff = d.dataset.diff as Difficulty; store.set('diff', diff); sfx.click(); menu(); }
  else if (el.closest('#play') || el.closest('#again')) { sfx.lock(); start(); }
  else if (el.closest('#arena')) { sfx.lock(); void openArenaView(); }
  else if (el.closest('#rules')) { sfx.click(); rules(); }
  else if (el.closest('#deck')) { sfx.click(); deck(); }
  else if (el.closest('#mute')) { setMuted(!isMuted()); menu(); }
  else if (el.closest('[data-back]') || el.closest('[data-menu]')) { sfx.click(); menu(); }
});
overlay.addEventListener('pointermove', e => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('.tilt');
  if (!el) return;
  const r = el.getBoundingClientRect();
  el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 18}deg`);
  el.style.setProperty('--rx', `${-((e.clientY - r.top) / r.height - 0.5) * 18}deg`);
});

/** Nouvelle interface « Arène » (bêta), chargée à part : l'interface arcade reste intacte. */
async function openArenaView() {
  overlay.hidden = true;
  const { openArena } = await import('./arena/arena');
  if (location.hash !== '#arene') history.replaceState(null, '', '#arene');
  openArena({ hero, diff, onExit: () => { history.replaceState(null, '', location.pathname + location.search); menu(); } });
}

menu();
if (location.hash === '#arene') void openArenaView();
