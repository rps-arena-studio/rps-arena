// Nouvelle interface « Arène » : 2D dessinée avec du relief, en parallèle de l'interface arcade.
// Même moteur, mêmes règles : seul le rendu change. Aucune règle n'est codée ici.
import { aiChoose, aiMulligan, type Difficulty } from '../engine/ai';
import { CARDS, HEROES } from '../engine/data';
import { cardBlockReason, isSuddenDeath, mulligan, newGame, resolveRound, startRound, timeLeft } from '../engine/engine';
import {
  RULES, SYMS, SYM_NAME, TIMING,
  type Choice, type GameEvent, type GameState, type HeroDef, type HeroId, type PlayerState, type Side, type Step, type Sym, type Target, type UnitAbility,
} from '../engine/types';
import { sfx } from '../ui/audio';
import { Fx } from '../ui/fx';
import { CARD_ART } from './art-cards';
import { BACKDROP, HERO_ART, HERO_PORTRAIT } from './art-heroes';
import { CREATURE_ART, EFFECT_GLYPH, HAND_ART } from './art-pieces';
import './arena.css';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode) => root.querySelector<T>(sel)!;
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const SYM_COLOR: Record<Sym, string> = { R: '#e08a3c', P: '#5fbf6a', S: '#d9487a' };
const KIND_FR: Record<string, string> = { unit: 'Créature', spell: 'Sort', trap: 'Piège', relic: 'Relique' };
const UNIT_TIP: Record<UnitAbility, string> = {
  golem: 'Victoire en Pierre : +2 dégâts',
  dryade: 'Victoire en Feuille : soigne ton héros de 3',
  faucheur: 'Victoire en Ciseaux : 2 dégâts à la créature adverse la plus faible',
  sentinelle: 'Garde : encaisse les attaques du duel à la place du héros',
};
const HERO_IDS: HeroId[] = ['colosse', 'assassin', 'druide'];
/** Emplacements des créatures (pieds) pour le joueur de gauche : devant, milieu, fond. */
const SLOT_POS: [number, number, number][] = [[305, 548, 0.92], [375, 486, 0.84], [430, 424, 0.76]];
const HERO_POS: [number, number][] = [[150, 470], [1130, 470]];
const ANIM_BUDGET = TIMING.reveal * 1000 - 350;

function slotPos(side: Side, i: number) {
  const [x, y, s] = SLOT_POS[i];
  return { x: side === 0 ? x : 1280 - x, y, s };
}

function baseDuration(ev: GameEvent): number {
  switch (ev.t) {
    case 'reveal': return 700;
    case 'card': return 450;
    case 'trap': return 450;
    case 'ult': return 750;
    case 'duel': return 600;
    case 'damage': return 380;
    case 'heal': return 300;
    case 'summon': return 320;
    case 'death': return 340;
    case 'info': return ev.text === 'Fin de partie' ? 0 : 450;
    case 'timeout': return 0;
  }
}

export function cardHTML(id: string, extra = '', attrs = '') {
  const d = CARDS[id];
  const tone = d.unit?.sym ? `sym-${d.unit.sym}` : `k-${d.kind}`;
  return `<div class="ar-card ${tone} ${extra}" ${attrs}>
    <div class="ar-cname">${esc(d.name)}</div>
    <div class="ar-cart">${CARD_ART[id] ?? ''}</div>
    <div class="ar-ckind">${KIND_FR[d.kind]}${d.unit ? ` · ${d.unit.hp} PV` : ''}</div>
    <div class="ar-ctext">${esc(d.text)}</div>
    <div class="ar-cost">${d.cost}</div></div>`;
}

export interface ArenaOptions { hero: HeroId; diff: Difficulty; onExit: () => void }

/** Ouvre l'arène par-dessus l'application (l'interface arcade est simplement masquée). */
export function openArena(o: ArenaOptions) {
  document.body.classList.add('arena-on');
  const root = document.createElement('div');
  root.id = 'arena';
  document.body.appendChild(root);
  let game: ArenaGame | null = null;
  const close = () => {
    game?.destroy();
    root.remove();
    document.body.classList.remove('arena-on');
    o.onExit();
  };
  const play = () => {
    game?.destroy();
    const others = HERO_IDS.filter(h => h !== o.hero);
    const foe = Math.random() < 0.25 ? o.hero : others[Math.floor(Math.random() * others.length)];
    game = new ArenaGame(root, o.hero, foe, o.diff, close, play);
    void game.start();
  };
  play();
}

/** Choix de la manche. `cards` = cartes déjà posées (définitif : elles ont quitté la main). */
interface Selection { sym?: Sym; target: Target; cards: number[]; trapSym?: Sym; ult: boolean }

class ArenaGame {
  private g!: GameState;
  private me: Side = 0;
  private foe: Side = 1;
  private sel: Selection = { target: { type: 'hero' }, cards: [], ult: false };
  /** Emplacement (0 devant, 1 milieu, 2 fond) occupé par chaque créature, par uid. Purement visuel. */
  private slotOf = new Map<number, number>();
  /** Emplacements choisis pour les créatures posées cette manche, dans l'ordre où elles arriveront. */
  private pendingSlots: number[] = [];
  private suppressClick = 0;
  private phase: 'intro' | 'decide' | 'resolve' | 'over' = 'intro';
  private roundStart = 0;
  private botChoice: Choice | null = null;
  private raf = 0;
  private rng = { seed: 1 };
  private fx: Fx;
  private speed = 1;
  private lastTick = -1;
  private st: HTMLElement;
  private bannerTimer: ReturnType<typeof setTimeout> | undefined;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private stats = { wins: 0, losses: 0, ties: 0, dealt: 0, syms: { R: 0, P: 0, S: 0 } as Record<Sym, number> };
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);

  constructor(
    private root: HTMLElement,
    private hero: HeroId,
    private foeHero: HeroId,
    private diff: Difficulty,
    private onQuit: () => void,
    private onAgain: () => void,
  ) {
    root.innerHTML = this.layout();
    this.st = $('#arStage', root);
    const fx = $<HTMLCanvasElement>('#arFx', this.st);
    this.fx = new Fx(fx, this.st);
    this.bind();
  }

  async start() {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    this.rng = { seed: seed ^ 0x9e3779b9 };
    this.g = newGame([this.hero, this.foeHero], seed);
    this.st.classList.add('pregame');
    this.renderBoard(this.g.players);
    this.renderCards();
    this.banner(`${HEROES[this.hero].name} contre ${HEROES[this.foeHero].name}`, 'info', 1500);
    await wait(1700);
    if (this.quit()) return;
    await this.mulliganStep();
    if (this.quit()) return;
    await this.countdown();
    if (this.quit()) return;
    this.st.classList.remove('pregame');
    this.beginDecision(performance.now());
    this.raf = requestAnimationFrame(this.loop);
  }

  destroy() {
    this.phase = 'over';
    cancelAnimationFrame(this.raf);
    removeEventListener('keydown', this.keyHandler);
    this.root.innerHTML = '';
  }

  private quit() { return (this.phase as string) === 'over'; }

  // ---------------------------------------------------------------- disposition

  private layout() {
    const me = HEROES[this.hero];
    const foe = HEROES[this.foeHero];
    const hud = (side: Side, h: HeroDef) => `
      <div class="ar-hud s${side}" id="arHud${side}">
        <div class="ar-portrait sym-${h.sym}" ${side === 0 ? 'data-ult title="Ultime : clique quand l’anneau est plein (ou touche U)"' : ''}>
          <div class="ar-ultring"></div><div class="ar-face">${HERO_PORTRAIT[h.id]}</div><span class="ar-ultlbl">${esc(h.ultName)}</span>
        </div>
        <div class="ar-hudbody">
          <div class="ar-name">${esc(h.name)}</div>
          <div class="ar-hp"><i></i><b></b></div>
          <div class="ar-row"><div class="ar-energy"></div><div class="ar-extras"></div></div>
        </div>
      </div>
      <div class="ar-history s${side}" id="arHist${side}"></div>`;
    const pads = (side: Side) => [0, 1, 2].map(i => {
      const p = slotPos(side, i);
      return `<div class="ar-pad s${side}" data-slot="${i}" style="left:${p.x}px;top:${p.y}px;--s:${p.s}"></div>`;
    }).join('');
    const heroEl = (side: Side, h: HeroDef) => `
      <div class="ar-hero s${side} sym-${h.sym} ${side === 1 ? 'ar-target' : ''}" id="arH${side}" style="left:${HERO_POS[side][0]}px;top:${HERO_POS[side][1]}px;z-index:${HERO_POS[side][1]}">
        <div class="ar-reticle"></div><div class="ar-shadow"></div><div class="ar-sprite"><div class="ar-body">${HERO_ART[h.id]}</div></div>
      </div>`;
    return `<div class="ar-stage" id="arStage">
      <div class="ar-shake">
        <div class="ar-bg">${BACKDROP}</div>
        <div class="ar-world">
          ${pads(0)}${pads(1)}
          ${heroEl(0, me)}${heroEl(1, foe)}
          <div class="ar-units" id="arUnits"></div>
          <div class="ar-duel">
            <div class="ar-hand s0" id="arHand0"></div>
            <div class="ar-hand s1" id="arHand1"></div>
          </div>
          <div class="ar-play s0" id="arPlay0"></div>
          <div class="ar-play s1" id="arPlay1"></div>
        </div>
      </div>
      ${hud(0, me)}${hud(1, foe)}
      <div class="ar-clock" id="arClock"><b id="arTime">3:00</b><span id="arRound">Manche 1 / ${TIMING.rounds}</span>
        <div class="ar-pick"><i id="arPickBar"></i></div><em id="arSd"></em></div>
      <button class="ar-quit" id="arQuit" title="Retour au menu">Menu</button>
      <div class="ar-choices" id="arChoices">
        ${SYMS.map((s, i) => `<button class="ar-choice sym-${s}" data-sym="${s}" title="${SYM_NAME[s]} (touche ${i + 1})">
          <span class="ar-medal"><span class="ar-medalart">${HAND_ART[s]}</span></span><span class="ar-clbl">${SYM_NAME[s]}</span><kbd>${i + 1}</kbd></button>`).join('')}
      </div>
      <div class="ar-handcards" id="arCards"></div>
      <div class="ar-piles" id="arPiles">
        <div class="ar-pile draw" title="Pioche : cartes restantes dans ton deck"><div class="ar-stack"><i></i><i></i><i></i></div><b id="arDraw">0</b><span>Pioche</span></div>
        <div class="ar-pile discard" title="Défausse : sorts et pièges joués, remélangés quand la pioche est vide"><div class="ar-stack"><i></i><i></i><i></i></div><b id="arDiscard">0</b><span>Défausse</span></div>
      </div>
      <div class="ar-trap" id="arTrap" hidden><span>Piéger quel symbole ?</span>
        ${SYMS.map(s => `<button data-trap="${s}" class="sym-${s}" title="${SYM_NAME[s]}">${HAND_ART[s]}</button>`).join('')}</div>
      <canvas id="arFx" class="ar-fx"></canvas>
      <div class="ar-banner" id="arBanner"></div>
      <div class="ar-toast" id="arToast"></div>
      <div class="ar-overlay" id="arOverlay" hidden></div>
    </div>`;
  }

  private bind() {
    const st = this.st;
    st.addEventListener('click', e => {
      const el = e.target as HTMLElement;
      const q = (s: string) => el.closest<HTMLElement>(s);
      if (performance.now() < this.suppressClick) return; // fin d'un glisser-déposer
      if (q('#arQuit')) { sfx.click(); return this.onQuit(); }
      const act = q('[data-act]')?.dataset.act;
      if (act === 'again') { sfx.lock(); return this.onAgain(); }
      if (act === 'menu') { sfx.click(); return this.onQuit(); }
      if (this.phase !== 'decide') return;
      const sym = q('[data-sym]');
      if (sym) return this.pickSym(sym.dataset.sym as Sym);
      const trap = q('[data-trap]');
      if (trap) { this.sel.trapSym = trap.dataset.trap as Sym; sfx.click(); $('#arTrap', st).hidden = true; return this.renderDecision(); }
      const card = q('[data-card]');
      if (card) return this.pickCard(Number(card.dataset.card));
      if (q('[data-ult]')) return this.toggleUlt();
      const unit = q('.ar-unit.s1');
      if (unit) return this.setTarget({ type: 'unit', uid: Number(unit.dataset.uid) });
      if (q('#arH1')) return this.setTarget({ type: 'hero' });
    });
    // Léger relief à la souris : le décor et la scène bougent à des vitesses différentes.
    st.addEventListener('pointermove', e => {
      const r = st.getBoundingClientRect();
      st.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      st.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    });
    st.addEventListener('pointerdown', e => this.dragStart(e));
    addEventListener('keydown', this.keyHandler);
  }

  /** Glisser-déposer d'une carte créature sur un emplacement libre de son côté de l'arène. */
  private dragStart(e: PointerEvent) {
    if (this.phase !== 'decide' || e.button !== 0) return;
    const cardEl = (e.target as HTMLElement).closest<HTMLElement>('#arCards [data-card]');
    if (!cardEl) return;
    const i = Number(cardEl.dataset.card);
    const id = this.g.players[this.me].hand[i];
    const def = CARDS[id];
    const isUnit = !!def.unit;
    if (this.blockReason(i)) return;
    const st = this.st;
    const sx = e.clientX, sy = e.clientY;
    let ghost: HTMLElement | null = null;
    let slot: number | undefined;
    let lastY = 720;
    let dropOn: HTMLElement | null = null;
    const toStage = (x: number, y: number) => {
      const r = st.getBoundingClientRect();
      const k = 1280 / r.width;
      return { x: (x - r.left) * k, y: (y - r.top) * k };
    };
    const free = () => this.freeSlots();
    const pads = () => st.querySelectorAll<HTMLElement>(`.ar-pad.s${this.me}`);
    const move = (ev: PointerEvent) => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
        ghost = document.createElement('div');
        ghost.className = `ar-drag s${this.me} ${isUnit ? `sym-${def.unit!.sym ?? 'N'}` : 'spell'}`;
        ghost.innerHTML = cardHTML(id) + (isUnit ? `<div class="ar-dragunit">${CREATURE_ART[def.unit!.ability]}</div>` : '');
        st.appendChild(ghost);
        cardEl.classList.add('dragging');
        st.classList.add('dragging-unit');
        const f = free();
        if (isUnit) pads().forEach(p => p.classList.toggle('drop', f.includes(Number(p.dataset.slot))));
        sfx.click();
      }
      const p = toStage(ev.clientX, ev.clientY);
      lastY = p.y;
      dropOn = isUnit ? null : (document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('.ar-unit.s1:not(.ar-ghost), #arH1') ?? null);
      st.querySelectorAll('.ar-droptarget').forEach(el => el.classList.remove('ar-droptarget'));
      dropOn?.classList.add('ar-droptarget');
      slot = undefined;
      let best = 95;
      if (isUnit) for (const k of free()) {
        const s = slotPos(this.me, k);
        const d = Math.hypot(p.x - s.x, p.y - (s.y - 40));
        if (d < best) { best = d; slot = k; }
      }
      ghost.classList.toggle('board', slot !== undefined || p.y < 540);
      ghost.classList.toggle('snap', slot !== undefined);
      if (slot !== undefined) {
        const s = slotPos(this.me, slot);
        ghost.style.left = `${s.x}px`;
        ghost.style.top = `${s.y}px`;
        ghost.style.setProperty('--s', String(s.s));
      } else {
        ghost.style.left = `${p.x}px`;
        ghost.style.top = `${p.y + 60}px`;
        ghost.style.setProperty('--s', '0.9');
      }
      pads().forEach(el => el.classList.toggle('hover', Number(el.dataset.slot) === slot));
    };
    const up = () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      if (!ghost) return; // simple clic : géré par l'événement click
      ghost.remove();
      cardEl.classList.remove('dragging');
      st.classList.remove('dragging-unit');
      pads().forEach(p => p.classList.remove('drop', 'hover'));
      st.querySelectorAll('.ar-droptarget').forEach(el => el.classList.remove('ar-droptarget'));
      this.suppressClick = performance.now() + 300;
      if (this.phase !== 'decide') return;
      if (isUnit) { if (slot !== undefined) this.pickCard(i, slot); return; }
      // Sort, piège ou relique : lâché sur l'arène = joué. Lâché sur un ennemi = il devient la cible.
      if (dropOn && def.kind === 'spell') {
        const t: Target = dropOn.id === 'arH1' ? { type: 'hero' } : { type: 'unit', uid: Number(dropOn.dataset.uid) };
        if (!def.needsUnitTarget || t.type === 'unit') this.setTarget(t, true);
      }
      if (lastY < 540 || dropOn) this.pickCard(i);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  /** Emplacements libres de mon côté : ni occupés, ni réservés par une créature posée cette manche. */
  private freeSlots(): number[] {
    const used = this.usedSlots(this.me);
    return [0, 1, 2].filter(k => !used.has(k) && !this.pendingSlots.includes(k));
  }

  /** Pourquoi je ne peux pas poser cette carte maintenant (compte les cartes déjà posées). */
  private blockReason(i: number): string | null {
    const id = this.g.players[this.me].hand[i];
    let why = cardBlockReason(this.g, this.me, i, this.sel.target, this.sel.cards);
    const foeUnits = this.g.players[this.foe].units;
    if (why && id && CARDS[id].needsUnitTarget && foeUnits.length && why.startsWith('Cible')) {
      why = cardBlockReason(this.g, this.me, i, { type: 'unit', uid: foeUnits[0].uid }, this.sel.cards);
    }
    return why;
  }

  private usedSlots(side: Side): Set<number> {
    const used = new Set<number>();
    for (const u of this.g.players[side].units) { const k = this.slotOf.get(u.uid); if (k !== undefined) used.add(k); }
    return used;
  }

  /** Emplacement d'une créature : celui qu'elle a déjà, sinon celui choisi au glisser-déposer, sinon le premier libre. */
  private slotFor(side: Side, uid: number, units: { uid: number }[]): number {
    const has = this.slotOf.get(uid);
    if (has !== undefined) return has;
    const used = new Set(units.map(u => this.slotOf.get(u.uid)).filter((k): k is number => k !== undefined));
    const want = side === this.me ? this.pendingSlots.shift() : undefined;
    const k = want !== undefined && !used.has(want) ? want : [0, 1, 2].find(n => !used.has(n)) ?? 0;
    this.slotOf.set(uid, k);
    return k;
  }

  /** Aperçu à 50 % des créatures posées cette manche, sur leur emplacement. */
  private renderGhost() {
    this.st.querySelectorAll('#arUnits .ar-ghost').forEach(el => el.remove());
    if (this.phase !== 'decide') return;
    const hand = this.g.players[this.me].hand;
    const units = this.sel.cards.map(i => CARDS[hand[i]]).filter(d => d.unit);
    units.forEach((def, k) => {
      const slot = this.pendingSlots[k];
      if (slot === undefined || !def.unit) return;
      const pos = slotPos(this.me, slot);
      const el = document.createElement('div');
      el.className = `ar-unit s${this.me} sym-${def.unit.sym ?? 'N'} ar-ghost`;
      el.style.cssText = `left:${pos.x}px;top:${pos.y}px;z-index:${pos.y};--s:${pos.s}`;
      el.innerHTML = `<div class="ar-shadow"></div><div class="ar-sprite"><div class="ar-body">${CREATURE_ART[def.unit.ability]}</div></div>`;
      $('#arUnits', this.st).appendChild(el);
    });
    // Sorts, pièges et reliques posés : petite pile près de ma main de duel (visible de moi seul).
    const others = this.sel.cards.filter(i => !CARDS[hand[i]].unit);
    $('#arPlay0', this.st).innerHTML = others.length
      ? `<div class="ar-committed">${others.map((i, k) => cardHTML(hand[i], '', `style="--k:${k}"`)).join('')}</div>` : '';
  }

  private onKey(e: KeyboardEvent) {
    if (this.phase !== 'decide') return;
    const i = ['1', '2', '3'].indexOf(e.key);
    if (i >= 0) this.pickSym(SYMS[i]);
    else if (e.key === 'u' || e.key === 'U') this.toggleUlt();
  }

  // ---------------------------------------------------------------- choix du joueur

  private pickSym(s: Sym) {
    this.sel.sym = s;
    sfx.select();
    this.renderDecision();
  }

  private setTarget(t: Target, quiet = false) {
    const hand = this.g.players[this.me].hand;
    // Une carte posée est définitive : on ne peut pas quitter la créature visée par une Dague.
    if (t.type === 'hero' && this.sel.cards.some(i => CARDS[hand[i]].needsUnitTarget)) {
      this.toast('Ta carte posée vise une créature');
      return;
    }
    this.sel.target = t;
    if (!quiet) sfx.click();
    this.renderDecision();
  }

  /** Poser une carte (clic ou glisser-déposer). C'est définitif : elle quitte la main tout de suite. */
  private pickCard(i: number, slot?: number) {
    if (this.sel.cards.includes(i)) return;
    const id = this.g.players[this.me].hand[i];
    const foeUnits = this.g.players[this.foe].units;
    // Une carte qui vise une créature choisit d'elle-même la première créature adverse.
    if (CARDS[id].needsUnitTarget && this.sel.target.type !== 'unit' && foeUnits.length) {
      this.sel.target = { type: 'unit', uid: foeUnits[0].uid };
    }
    const why = cardBlockReason(this.g, this.me, i, this.sel.target, this.sel.cards);
    if (why) { this.toast(why); sfx.tie(); return; }
    this.sel.cards.push(i);
    if (CARDS[id].unit) {
      const free = this.freeSlots();
      this.pendingSlots.push(slot !== undefined && free.includes(slot) ? slot : free[0]);
      sfx.summon();
    } else sfx.select();
    if (CARDS[id].needsSym) $('#arTrap', this.st).hidden = false;
    this.renderDecision();
  }

  private toggleUlt() {
    if (this.g.players[this.me].ult < RULES.ultMax) { this.toast('Ultime pas encore chargé'); return; }
    this.sel.ult = !this.sel.ult;
    this.sel.ult ? sfx.ult() : sfx.click();
    this.renderDecision();
  }

  private toast(msg: string) {
    const t = $('#arToast', this.st);
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('on'), 1600);
  }

  private banner(text: string, cls: string, ms = 900) {
    const b = $('#arBanner', this.st);
    b.className = `ar-banner on ${cls}`;
    b.innerHTML = `<span>${esc(text)}</span>`;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove('on'), ms);
  }

  // ---------------------------------------------------------------- rendu

  private renderBoard(players: [PlayerState, PlayerState]) {
    for (const side of [0, 1] as Side[]) this.renderHud(players[side], side);
    this.renderUnits(players);
    const me = players[this.me];
    $('#arDraw', this.st).textContent = String(me.deck.length);
    $('#arDiscard', this.st).textContent = String(me.discard.length);
    $('#arPiles', this.st).classList.toggle('empty-draw', me.deck.length === 0);
  }

  private renderHud(p: PlayerState, side: Side) {
    const hud = $('#arHud' + side, this.st);
    const hp = Math.max(0, p.hp);
    $('.ar-hp i', hud).style.width = `${(hp / p.maxHp) * 100}%`;
    $('.ar-hp', hud).classList.toggle('low', hp <= p.maxHp * 0.3);
    $('.ar-hp b', hud).textContent = `${hp} / ${p.maxHp}`;
    // Énergie déjà engagée par les cartes posées cette manche : gemmes éteintes en orange.
    const spent = side === this.me && this.phase === 'decide' ? this.sel.cards.reduce((sum, i) => sum + (CARDS[p.hand[i]]?.cost ?? 0), 0) : 0;
    $('.ar-energy', hud).innerHTML = Array.from({ length: RULES.maxEnergy }, (_, k) =>
      `<i class="${k < p.energy - spent ? 'on' : k < p.energy ? 'spent' : ''}"></i>`).join('');
    const por = $('.ar-portrait', hud);
    por.style.setProperty('--u', String(Math.min(1, p.ult / RULES.ultMax)));
    por.classList.toggle('ready', p.ult >= RULES.ultMax);
    por.classList.toggle('armed', side === this.me && this.sel.ult && this.phase === 'decide');
    const relics = p.relics.map(r => `<span class="ar-relic" title="${esc(CARDS[r].name)} : ${esc(CARDS[r].text)}">${CARD_ART[r] ?? ''}</span>`).join('');
    const trap = p.trap === null ? '' : side === this.me
      ? `<span class="ar-traptok sym-${p.trap}" title="Ton piège : ${SYM_NAME[p.trap]}">${HAND_ART[p.trap]}</span>`
      : `<span class="ar-traptok hidden" title="Piège adverse posé (symbole secret)">?</span>`;
    $('.ar-extras', hud).innerHTML = relics + trap;
    const hist = p.history.slice(-6);
    $('#arHist' + side, this.st).innerHTML = hist.length
      ? `<span class="ar-hlbl">${side === this.me ? 'Tes coups' : 'Ses coups'}</span>` + hist.map((s, k) => `<span class="ar-hchip sym-${s} ${k === hist.length - 1 ? 'last' : ''}" title="${SYM_NAME[s]}">${HAND_ART[s]}</span>`).join('')
      : '';
  }

  private renderUnits(players: [PlayerState, PlayerState]) {
    const host = $('#arUnits', this.st);
    const alive = new Set<string>();
    for (const side of [0, 1] as Side[]) {
      players[side].units.forEach(u => {
        const key = String(u.uid);
        alive.add(key);
        let el = host.querySelector<HTMLElement>(`[data-uid="${key}"]`);
        if (!el) {
          el = document.createElement('div');
          el.className = `ar-unit s${side} sym-${u.sym ?? 'N'} ${side === this.foe ? 'ar-target' : ''}`;
          el.dataset.uid = key;
          el.title = `${u.name} : ${UNIT_TIP[u.ability]}`;
          el.innerHTML = `<div class="ar-reticle"></div><div class="ar-shadow"></div>
            <div class="ar-sprite"><div class="ar-body">${CREATURE_ART[u.ability]}</div></div>
            <div class="ar-plaque">${u.sym ? `<span class="ar-mini sym-${u.sym}">${HAND_ART[u.sym]}</span><span class="ar-arrow"></span>` : ''}<span class="ar-glyph">${EFFECT_GLYPH[u.ability]}</span><b></b></div>`;
          host.appendChild(el);
        }
        const pos = slotPos(side, this.slotFor(side, u.uid, players[side].units));
        el.style.left = `${pos.x}px`;
        el.style.top = `${pos.y}px`;
        el.style.zIndex = String(pos.y);
        el.style.setProperty('--s', String(pos.s));
        el.style.setProperty('--hp', String(Math.max(0, u.hp) / u.maxHp));
        $('b', el).textContent = String(Math.max(0, u.hp));
      });
    }
    host.querySelectorAll<HTMLElement>('.ar-unit:not(.ar-ghost)').forEach(el => { if (!alive.has(el.dataset.uid!)) el.remove(); });
    this.renderTargets();
  }

  private renderTargets() {
    const t = this.sel.target;
    const on = this.phase === 'decide';
    $('#arH1', this.st).classList.toggle('targeted', on && t.type === 'hero');
    this.st.querySelectorAll<HTMLElement>('.ar-unit').forEach(el => {
      el.classList.toggle('targeted', on && t.type === 'unit' && el.dataset.uid === String(t.uid));
    });
  }

  private renderCards() {
    const p = this.g.players[this.me];
    const shown = p.hand.map((id, i) => ({ id, i })).filter(c => !this.sel.cards.includes(c.i));
    const n = shown.length;
    $('#arCards', this.st).innerHTML = shown.map(({ id, i }, pos) => {
      const off = pos - (n - 1) / 2;
      const why = this.phase === 'decide' ? this.blockReason(i) : null;
      const blocked = why !== null;
      return cardHTML(id, blocked ? 'blocked' : '',
        `data-card="${i}" style="--i:${off};--y:${(off * off * 7).toFixed(1)}px" ${blocked ? `data-why="${esc(why!)}"` : ''}`);
    }).join('');
  }

  private renderDecision() {
    this.st.querySelectorAll<HTMLElement>('.ar-choice').forEach(b => b.classList.toggle('on', b.dataset.sym === this.sel.sym));
    this.renderCards();
    this.renderTargets();
    this.renderHud(this.g.players[this.me], this.me);
    this.setHand(this.me, this.sel.sym ?? null, this.sel.sym ? 'preview' : 'waiting');
    const hand = this.g.players[this.me].hand;
    if (!this.sel.cards.some(i => CARDS[hand[i]].needsSym)) $('#arTrap', this.st).hidden = true;
    this.renderGhost();
    this.st.querySelectorAll<HTMLElement>('#arTrap [data-trap]').forEach(b =>
      b.classList.toggle('on', b.dataset.trap === (this.sel.trapSym ?? this.sel.sym)));
  }

  private setHand(side: Side, sym: Sym | null, state = '') {
    const el = $('#arHand' + side, this.st);
    el.className = `ar-hand s${side} ${state} ${sym ? 'sym-' + sym : ''}`;
    el.innerHTML = `<div class="ar-handart">${HAND_ART[sym ?? 'R']}</div>${state === 'waiting' && side === this.foe ? '<span class="ar-think">?</span>' : ''}`;
  }

  // ---------------------------------------------------------------- avant-partie

  private async mulliganStep() {
    const ov = $('#arOverlay', this.st);
    const out = new Set<number>();
    const hand = this.g.players[this.me].hand;
    const draw = () => {
      ov.innerHTML = `<div class="ar-panel ar-mull"><h2>Ta main de départ</h2>
        <p>Clique les cartes à remplacer. Elles repartent dans le deck.</p>
        <div class="ar-mullcards">${hand.map((id, i) => cardHTML(id, out.has(i) ? 'swap' : '', `data-mull="${i}"`)).join('')}</div>
        <div class="ar-mullbar"><i></i></div>
        <button class="ar-btn" data-keep>${out.size ? `Remplacer ${out.size} carte${out.size > 1 ? 's' : ''}` : 'Garder ma main'}</button></div>`;
    };
    ov.hidden = false;
    draw();
    await new Promise<void>(resolve => {
      const end = performance.now() + RULES.mulliganSeconds * 1000;
      const finish = () => { clearInterval(iv); ov.removeEventListener('click', onClick); resolve(); };
      const onClick = (e: Event) => {
        const el = e.target as HTMLElement;
        const c = el.closest<HTMLElement>('[data-mull]');
        if (c) { const i = Number(c.dataset.mull); out.has(i) ? out.delete(i) : out.add(i); sfx.click(); draw(); }
        else if (el.closest('[data-keep]')) { sfx.lock(); finish(); }
      };
      const iv = setInterval(() => {
        const left = (end - performance.now()) / 1000;
        const bar = ov.querySelector<HTMLElement>('.ar-mullbar i');
        if (bar) bar.style.width = `${Math.max(0, left / RULES.mulliganSeconds) * 100}%`;
        if (left <= 0 || this.quit()) finish();
      }, 100);
      ov.addEventListener('click', onClick);
    });
    if (this.quit()) return;
    mulligan(this.g, this.me, [...out]);
    mulligan(this.g, this.foe, aiMulligan(this.g, this.foe));
    ov.hidden = true;
    ov.innerHTML = '';
    this.renderCards();
  }

  private async countdown() {
    for (const [t, big] of [['3', false], ['2', false], ['1', false], ['Combat !', true]] as const) {
      if (this.quit()) return;
      this.banner(t, big ? 'fight' : 'count', big ? 800 : 600);
      big ? sfx.fight() : sfx.count();
      if (big) this.fx.shake(14);
      await wait(big ? 800 : 650);
    }
  }

  // ---------------------------------------------------------------- boucle de manche

  private beginDecision(at: number) {
    this.phase = 'decide';
    this.sel = { target: { type: 'hero' }, cards: [], ult: false };
    this.pendingSlots = [];
    this.roundStart = Math.max(at, performance.now() - 200);
    this.lastTick = -1;
    this.botChoice = aiChoose(this.g, this.foe, this.diff, this.rng);
    $('#arPlay0', this.st).innerHTML = '';
    $('#arPlay1', this.st).innerHTML = '';
    this.setHand(this.foe, null, 'waiting');
    this.st.classList.add('deciding');
    this.st.classList.toggle('sudden', isSuddenDeath(this.g.round));
    if (this.g.round === TIMING.rounds - TIMING.suddenDeathRounds + 1) this.banner('Mort subite', 'info', 1400);
    else if (this.g.round === TIMING.rounds) this.banner('Dernière manche', 'info', 1400);
    this.renderBoard(this.g.players);
    this.renderDecision();
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.quit()) return;
    const into = (performance.now() - this.roundStart) / 1000;
    const round = this.g.round;
    const left = timeLeft(round, this.phase === 'decide' ? into : TIMING.choose + Math.min(into - TIMING.choose, TIMING.reveal));
    const secs = Math.ceil(left);
    const st = this.st;
    $('#arTime', st).textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    $('#arRound', st).textContent = `Manche ${Math.min(round, TIMING.rounds)} / ${TIMING.rounds}`;
    const sd = isSuddenDeath(round);
    $('#arClock', st).classList.toggle('sudden', sd);
    $('#arSd', st).textContent = sd ? 'Mort subite · dégâts ×1,5' : '';
    if (this.phase !== 'decide') return;
    const pickLeft = TIMING.choose - into;
    const bar = $('#arPickBar', st);
    bar.style.width = `${Math.max(0, pickLeft / TIMING.choose) * 100}%`;
    bar.classList.toggle('hurry', pickLeft < 3);
    const sec = Math.ceil(pickLeft);
    if (pickLeft < 3.5 && sec !== this.lastTick) { this.lastTick = sec; sfx.tick(); }
    if (pickLeft <= 0) void this.resolve();
  };

  private async resolve() {
    this.phase = 'resolve';
    this.renderGhost();
    this.st.classList.remove('deciding');
    $('#arTrap', this.st).hidden = true;
    if (!this.sel.sym) {
      this.sel.sym = SYMS[Math.floor(Math.random() * 3)];
      this.toast('Temps écoulé : symbole au hasard');
    }
    sfx.lock();
    const mine: Choice = { sym: this.sel.sym, target: this.sel.target, cards: [...this.sel.cards], trapSym: this.sel.trapSym, ult: this.sel.ult };
    const choices: [Choice, Choice] = this.me === 0 ? [mine, this.botChoice!] : [this.botChoice!, mine];
    this.stats.syms[mine.sym]++;
    const steps = resolveRound(this.g, choices);
    this.sel.cards = []; // la main du moteur est à jour : plus rien à masquer
    this.renderTargets();
    const total = steps.reduce((acc, s) => acc + baseDuration(s.ev), 0);
    this.speed = Math.min(1, ANIM_BUDGET / Math.max(1, total));
    await this.play(steps);
    if (this.quit()) return;
    if (this.g.winner !== null) return this.finish();
    const next = this.roundStart + (TIMING.choose + TIMING.reveal) * 1000;
    await wait(Math.max(0, next - performance.now()));
    if (this.quit()) return;
    startRound(this.g);
    this.beginDecision(next);
  }

  private pause(ms: number) { return wait(ms * this.speed); }

  private targetEl(side: Side, t: Target): HTMLElement | null {
    if (t.type === 'hero') return $('#arH' + side, this.st);
    return this.st.querySelector<HTMLElement>(`.ar-unit[data-uid="${t.uid}"]`);
  }

  private retrigger(el: Element, cls: string) {
    el.classList.remove(cls);
    void (el as HTMLElement).offsetWidth;
    el.classList.add(cls);
  }

  private async play(steps: Step[]) {
    for (const { ev, snap } of steps) {
      if (this.quit()) return;
      const d = baseDuration(ev);
      switch (ev.t) {
        case 'reveal': {
          // Le « chi-fou-mi » : les deux poings tremblent, puis les gestes apparaissent.
          this.setHand(this.me, null, 'shake');
          this.setHand(this.foe, null, 'shake');
          await this.pause(d * 0.45);
          this.setHand(this.me, ev.syms[this.me], 'reveal');
          this.setHand(this.foe, ev.syms[this.foe], 'reveal');
          sfx.reveal();
          this.fx.shake(8);
          this.renderBoard(snap);
          await this.pause(d * 0.55);
          break;
        }
        case 'card': {
          const box = $('#arPlay' + ev.side, this.st);
          box.innerHTML = cardHTML(ev.cardId, 'shown');
          this.retrigger(box, 'pop');
          sfx.summon();
          this.renderBoard(snap);
          await this.pause(d);
          break;
        }
        case 'trap': {
          this.banner('Embuscade !', 'trap', 700);
          sfx.trap();
          this.fx.shake(10);
          await this.pause(d);
          break;
        }
        case 'ult': {
          const h = HEROES[ev.hero];
          this.banner(h.ultName, `ult s${ev.side}`, 900);
          sfx.ult();
          this.fx.shake(18);
          const el = $('#arH' + ev.side, this.st);
          this.retrigger(el, 'ulting');
          const c = this.fx.center(el);
          this.fx.burst(c.x, c.y - 80, SYM_COLOR[h.sym], 60, 10);
          await this.pause(d);
          break;
        }
        case 'duel': {
          const w = ev.winner;
          const ms = snap[this.me].history.at(-1)!;
          const fs = snap[this.foe].history.at(-1)!;
          if (w === null) {
            this.banner('Égalité', 'tie', 700);
            sfx.tie();
            this.setHand(this.me, ms, 'tie');
            this.setHand(this.foe, fs, 'tie');
            this.stats.ties++;
          } else {
            const iWin = w === this.me;
            this.banner(ev.feint !== undefined ? (iWin ? 'Feinte gagnante' : 'Feinte adverse') : iWin ? 'Gagné' : 'Perdu', iWin ? 'win' : 'lose', 700);
            iWin ? sfx.win() : sfx.lose();
            this.setHand(this.me, ms, iWin ? 'winner' : 'loser');
            this.setHand(this.foe, fs, iWin ? 'loser' : 'winner');
            this.retrigger($('#arH' + w, this.st), 'lunge');
            const c = this.fx.center($('#arHand' + w, this.st));
            this.fx.burst(c.x, c.y, SYM_COLOR[snap[w].history.at(-1)!], 40, 9);
            iWin ? this.stats.wins++ : this.stats.losses++;
          }
          await this.pause(d);
          break;
        }
        case 'damage': {
          const el = this.targetEl(ev.side, ev.target);
          if (el) {
            const c = this.fx.center($('.ar-sprite', el));
            this.fx.float(c.x, c.y - 30, `-${ev.amount}`, ev.amount >= 8 ? 'dmg big' : 'dmg');
            this.fx.burst(c.x, c.y, ev.side === this.me ? '#c0392b' : '#f0c060', 10 + ev.amount * 3, 4 + ev.amount * 0.6);
            this.fx.shake(Math.min(26, 4 + ev.amount * 2));
            this.retrigger(el, 'hit');
          }
          sfx.hit(ev.amount >= 7);
          if (ev.side === this.foe) this.stats.dealt += ev.amount;
          await this.pause(d * 0.3);
          this.renderBoard(snap);
          await this.pause(d * 0.7);
          break;
        }
        case 'heal': {
          const el = this.targetEl(ev.side, ev.target);
          if (el) {
            const c = this.fx.center($('.ar-sprite', el));
            this.fx.float(c.x, c.y - 30, `+${ev.amount}`, 'heal');
            this.fx.burst(c.x, c.y, '#5fbf6a', 14, 3);
            this.retrigger(el, 'healed');
          }
          sfx.heal();
          this.renderBoard(snap);
          await this.pause(d);
          break;
        }
        case 'summon': {
          this.renderBoard(snap);
          const el = this.st.querySelector(`.ar-unit[data-uid="${ev.uid}"]`);
          if (el) {
            this.retrigger(el, 'summoned');
            const c = this.fx.center(el);
            this.fx.burst(c.x, c.y + 20, '#e9dcc0', 24, 5);
          }
          sfx.summon();
          await this.pause(d);
          break;
        }
        case 'death': {
          const el = this.st.querySelector(`.ar-unit[data-uid="${ev.uid}"]`);
          if (el) { const c = this.fx.center(el); this.fx.burst(c.x, c.y, '#e9dcc0', 40, 8); el.classList.add('dying'); }
          sfx.hit(true);
          await this.pause(d);
          this.renderBoard(snap);
          break;
        }
        case 'info':
          if (ev.text !== 'Fin de partie') { this.banner(ev.text, 'info', 700); await this.pause(d); }
          break;
        case 'timeout':
          await this.drain(snap, ev.hp);
          break;
      }
    }
    this.renderBoard(this.g.players);
    this.renderCards();
  }

  /** Fin du chrono : les PV descendent ensemble ; le premier à 0 perd. */
  private async drain(snap: [PlayerState, PlayerState], hp: [number, number]) {
    this.banner('Temps écoulé', 'info', 1200);
    await wait(1100);
    const n = Math.max(0, Math.min(hp[0], hp[1]));
    const tick = Math.max(45, Math.min(140, 1800 / Math.max(1, n)));
    const view = structuredClone(snap) as [PlayerState, PlayerState];
    for (let k = 1; k <= n; k++) {
      view[0].hp = hp[0] - k;
      view[1].hp = hp[1] - k;
      this.renderBoard(view);
      sfx.tick();
      await wait(tick);
    }
    const loser = hp[0] === hp[1] ? null : hp[0] < hp[1] ? 0 : 1;
    if (loser === null) { this.banner('Égalité', 'tie', 1200); sfx.tie(); }
    else {
      const el = $('#arH' + loser, this.st);
      this.retrigger(el, 'hit');
      const c = this.fx.center(el);
      this.fx.burst(c.x, c.y, '#e9dcc0', 60, 10);
      this.fx.shake(20);
      sfx.hit(true);
    }
    await wait(900);
  }

  private finish() {
    if (this.quit()) return;
    this.phase = 'over';
    cancelAnimationFrame(this.raf);
    removeEventListener('keydown', this.keyHandler);
    const winner = this.g.winner!;
    const won = winner === this.me;
    const draw = winner === 'draw';
    if (!draw) $('#arH' + (won ? this.foe : this.me), this.st).classList.add('fallen');
    try {
      const key = 'rps-arena:record';
      const rec = JSON.parse(localStorage.getItem(key) || '{"w":0,"l":0}');
      if (!draw) { won ? rec.w++ : rec.l++; localStorage.setItem(key, JSON.stringify(rec)); }
    } catch { /* stockage indisponible */ }
    won ? sfx.win() : sfx.lose();
    const s = this.stats;
    const total = Math.max(1, s.syms.R + s.syms.P + s.syms.S);
    const timeout = this.g.round >= TIMING.rounds && this.g.players.every(p => p.hp > 0);
    setTimeout(() => {
      const ov = $('#arOverlay', this.st);
      ov.hidden = false;
      ov.innerHTML = `<div class="ar-panel ar-end ${won ? 'won' : draw ? 'draw' : 'lost'}">
        <h2>${won ? 'Victoire' : draw ? 'Égalité parfaite' : 'Défaite'}</h2>
        <p>${HEROES[this.hero].name} contre ${HEROES[this.foeHero].name} · ${timeout ? 'fin du chrono, aux PV' : `KO à la manche ${this.g.round}`}</p>
        <div class="ar-stats">
          <div><b>${s.wins}</b><span>duels gagnés</span></div><div><b>${s.ties}</b><span>égalités</span></div>
          <div><b>${s.losses}</b><span>duels perdus</span></div><div><b>${s.dealt}</b><span>dégâts infligés</span></div>
        </div>
        ${SYMS.map(k => `<div class="ar-bar sym-${k}"><span>${SYM_NAME[k]}</span><i style="width:${(s.syms[k] / total) * 100}%"></i><b>${Math.round((s.syms[k] / total) * 100)} %</b></div>`).join('')}
        <div class="ar-btns"><button class="ar-btn" data-act="again">Rejouer</button><button class="ar-btn ghost" data-act="menu">Menu</button></div>
      </div>`;
    }, 900);
  }
}
