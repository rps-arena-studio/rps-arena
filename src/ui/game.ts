import { aiChoose, aiMulligan, type Difficulty } from '../engine/ai';
import { CARDS, HEROES } from '../engine/data';
import { cardBlockReason, freeSlot, isSuddenDeath, mulligan, newGame, resolveRound, startRound, timeLeft } from '../engine/engine';
import {
  RULES, SYMS, SYM_NAME, TIMING,
  type Choice, type GameEvent, type GameState, type HeroId, type PlayerState, type Side, type Step, type Sym, type Target, type Unit,
} from '../engine/types';
import { announce, loadVoices, playVoice, sfx, warmVoices, type VoiceLine } from './audio';
import { Fx } from './fx';
import { CARD_ICON, HERO_ICON, ICON_BOLT, ICON_HEART, ICON_SOUND_ON, SYM_ICON } from './icons';
import { Coach, type TutoCtx, type TutoScript } from './tutorial';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KIND: Record<string, string> = { unit: 'Unité', spell: 'Sort', trap: 'Piège', relic: 'Relique' };
const SYM_COLOR: Record<Sym, string> = { R: '#ff9a3c', P: '#41e08a', S: '#ff4fa3' };
const BEATEN: Record<Sym, Sym> = { R: 'S', P: 'R', S: 'P' };
/** Effet d'une unité en quelques mots, lisible sur le plateau. */
const UNIT_EFFECT: Record<Unit['ability'], string> = {
  golem: 'Gagne en Pierre : +2 dégâts',
  dryade: 'Gagne en Feuille : soin 3',
  faucheur: 'Gagne en Ciseaux : 2 dégâts à l’unité la plus faible',
  sentinelle: 'Garde : encaisse les duels à la place du héros',
};
/** Durée max des animations d'une manche : la révélation dure TIMING.reveal secondes en tout. */
const ANIM_BUDGET = TIMING.reveal * 1000 - 350;

export interface MatchResult {
  winner: Side | 'draw';
  hero: HeroId;
  foe: HeroId;
  rounds: number;
  seconds: number;
  /** La partie s'est terminée au chrono (aucun KO). */
  timeout: boolean;
  /** Le joueur a abandonné. */
  forfeit?: boolean;
  stats: { wins: number; losses: number; ties: number; dealt: number; syms: Record<Sym, number> };
}

interface Selection { sym?: Sym; target: Target; card?: number; unit?: number; slot?: number; trapSym?: Sym; ult: boolean }

/** Mots-clés : en gras sur les cartes, définis dans la bulle du zoom de la collection. */
export const KEYWORDS: Record<string, string> = {
  'Résonance': "Effet bonus de l'unité, déclenché chaque fois que tu gagnes le duel avec le symbole indiqué.",
  'Garde': 'Protège ton héros : les attaques du duel qui le visent frappent d’abord cette unité.',
  'Relique': 'Reste en jeu toute la partie et applique son effet en continu.',
  'Piège': 'Carte posée en secret, déclenchée quand l’adversaire fait le bon choix.',
};
const KW_RE = new RegExp(`(^|[^\\p{L}])(${Object.keys(KEYWORDS).join('|')})(?![\\p{L}])`, 'gu');
export const kwText = (t: string) => esc(t).replace(KW_RE, '$1<b class="kw">$2</b>');
export const cardKeywords = (id: string) => Object.keys(KEYWORDS).filter(k => new RegExp(`(^|[^\\p{L}])${k}(?![\\p{L}])`, 'u').test(CARDS[id].text));

export function cardHTML(id: string, extra = '', attrs = '') {
  const d = CARDS[id];
  const sym = d.unit?.sym ?? '';
  const tag = d.unit ? `${KIND[d.kind]} ${d.unit.sym ? SYM_NAME[d.unit.sym] : 'neutre'} · ${d.unit.hp} PV` : KIND[d.kind];
  // Couleur : carte d'un héros = couleur du héros ; unité commune = gris neutre ; sinon couleur du type.
  const tint = d.hero ? `tint-${HEROES[d.hero].sym}` : d.unit ? 'tint-neutral' : '';
  return `<div class="card tilt k-${d.kind} ${sym ? 'sym-' + sym : ''} ${tint} ${extra}" ${attrs}>
    <div class="face"><div class="cost">${d.cost}</div>
    <div class="art">${CARD_ICON[id] ?? ''}</div>
    <div class="cname">${esc(d.name)}</div>
    <div class="ctext">${kwText(d.text)}</div>
    <div class="ctag">${tag}</div></div></div>`;
}

/** Durée de base de l'animation d'un événement (ms), avant compression dans le budget de la manche. */
function baseDuration(ev: GameEvent): number {
  switch (ev.t) {
    case 'reveal': return 650;
    case 'card': return 450;
    case 'trap': return 450;
    case 'ult': return 750;
    case 'duel': return 550;
    case 'damage': return 380;
    case 'heal': return 300;
    case 'summon': return 280;
    case 'death': return 320;
    case 'info': return ev.text === 'Fin de partie' ? 0 : 450;
    case 'timeout': return 0; // hors budget : c'est la fin de la partie
  }
}

export class GameView {
  private g!: GameState;
  private me: Side = 0;
  private foe: Side = 1;
  private sel: Selection = { target: { type: 'hero' }, ult: false };
  private phase: 'intro' | 'decide' | 'resolve' | 'over' = 'intro';
  /** Instant (performance.now) où la manche en cours a commencé. */
  private roundStart = 0;
  private botChoice: Choice | null = null;
  private raf = 0;
  private rng = { seed: 1 };
  private fx: Fx;
  private speed = 1;
  private bannerTimer: ReturnType<typeof setTimeout> | undefined;
  private stats: MatchResult['stats'] = { wins: 0, losses: 0, ties: 0, dealt: 0, syms: { R: 0, P: 0, S: 0 } };
  private lastTick = -1;
  private forfeited = false;
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);
  /** Tutoriel : bulle d'aide, et temps figé tant qu'une étape attend le joueur. */
  private coach?: Coach;
  private frozen = false;
  private frozenAt = 0;

  constructor(
    private stage: HTMLElement,
    private hero: HeroId,
    private foeHero: HeroId,
    private diff: Difficulty,
    private onHeat: (h: number) => void,
    private onEnd: (r: MatchResult) => void,
    /** Deck construit par le joueur (sinon le deck de départ du héros). */
    private deck?: readonly string[],
    /** Script du tutoriel : combat entièrement guidé. */
    private tuto?: TutoScript,
  ) {
    stage.innerHTML = this.layout();
    this.fx = new Fx($<HTMLCanvasElement>('#fx', stage), stage);
    this.bind();
    if (tuto) {
      this.coach = new Coach(stage, () => this.tutoCtx());
      $('#forfeitBtn', stage).textContent = 'Quitter le tuto';
    }
  }

  private tutoCtx(): TutoCtx {
    const h = this.g.players[this.me].hand, s = this.sel;
    return { sym: s.sym, target: s.target, ult: s.ult, trapSym: s.trapSym,
      card: s.card !== undefined ? h[s.card] : undefined, unit: s.unit !== undefined ? h[s.unit] : undefined };
  }

  async start() {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    this.rng = { seed: seed ^ 0x9e3779b9 };
    this.g = newGame([this.hero, this.foeHero], seed, [this.deck]);
    if (this.tuto) {
      // Mains et pioches fixées : le script tombe juste à chaque fois.
      this.g.players.forEach((p, s) => { p.hand = [...this.tuto!.hands[s]]; p.deck = [...this.tuto!.decks[s]]; p.mulliganDone = true; });
    }
    this.onHeat(0);
    // Avant le chrono : face-à-face des héros, mulligan, puis 3, 2, 1, Fight!
    this.stage.classList.add('pregame');
    warmVoices();
    const voices = loadVoices();
    $('#roundNo', this.stage).textContent = `Manche 1 / ${TIMING.rounds}`;
    this.renderBoard(this.g.players);
    await this.intro();
    if (this.quit()) return;
    if (!this.tuto) await this.mulliganStep();
    if (this.quit()) return;
    await Promise.race([voices, wait(1500)]);
    await this.countdown();
    if (this.quit()) return;
    this.stage.classList.remove('pregame');
    this.beginDecision(performance.now());
    this.loop();
  }

  private quit() { return (this.phase as string) === 'over'; }

  // ---------------------------------------------------------------- avant-partie

  private async intro() {
    const side = (id: HeroId, cls: string, who: string) => {
      const h = HEROES[id];
      return `<div class="vs-side ${cls} sym-${h.sym}">
        <div class="vs-pic">${HERO_ICON[id]}</div>
        <div class="vs-who">${who}</div>
        <div class="vs-name">${esc(h.name)}</div>
        <div class="vs-aff">${SYM_ICON[h.sym]}${SYM_NAME[h.sym]} · ${h.hp} PV</div>
      </div>`;
    };
    const el = $('#intro', this.stage);
    el.innerHTML = `${side(this.hero, 'me', 'Toi')}<div class="vs-mid">VS</div>${side(this.foeHero, 'foe', `Bot ${this.diff}`)}`;
    el.hidden = false;
    sfx.reveal();
    await wait(650);
    sfx.hit(true);
    this.fx.shake(14);
    await wait(2100);
    el.classList.add('out');
    await wait(400);
    el.hidden = true;
    el.classList.remove('out');
  }

  private async mulliganStep() {
    const el = $('#mull', this.stage);
    const out = new Set<number>();
    const foe = HEROES[this.foeHero];
    const render = (hand: string[], fresh: number[] = []) => {
      el.querySelector('.mcards')!.innerHTML = hand.map((id, i) =>
        `<button class="mcard ${out.has(i) ? 'out' : ''} ${fresh.includes(i) ? 'fresh' : ''}" data-m="${i}">${cardHTML(id)}<span class="mx">Remplacer</span></button>`).join('');
    };
    el.innerHTML = `<h2>Ta main de départ</h2>
      <p>Clique les cartes que tu veux remplacer. Elles repartent dans le deck.</p>
      <div class="mcards"></div>
      <p class="mfoe">En face : <b>${esc(foe.name)}</b> ${SYM_ICON[foe.sym]} ${esc(foe.passive)}</p>
      <button class="btn play" id="mOk">C'est parti</button>
      <div class="mtime"><i></i></div>`;
    render(this.g.players[this.me].hand);
    el.hidden = false;

    await new Promise<void>(done => {
      const end = performance.now() + RULES.mulliganSeconds * 1000;
      const bar = $('.mtime i', el);
      const tick = () => {
        if (this.quit() || !el.isConnected) return done();
        const left = (end - performance.now()) / 1000;
        bar.style.width = `${Math.max(0, left / RULES.mulliganSeconds) * 100}%`;
        if (left <= 0) return finish();
        requestAnimationFrame(tick);
      };
      const onClick = (e: Event) => {
        const t = e.target as HTMLElement;
        const c = t.closest<HTMLElement>('[data-m]');
        if (c) {
          const i = Number(c.dataset.m);
          out.has(i) ? out.delete(i) : out.add(i);
          sfx.select();
          render(this.g.players[this.me].hand);
        } else if (t.closest('#mOk')) finish();
      };
      const finish = () => { el.removeEventListener('click', onClick); done(); };
      el.addEventListener('click', onClick);
      tick();
    });
    if (this.quit()) return;

    const replaced = mulligan(this.g, this.me, [...out]);
    mulligan(this.g, this.foe, aiMulligan(this.g, this.foe));
    out.clear();
    $('#mOk', el).remove();
    $('.mtime', el).remove();
    if (replaced.length) {
      sfx.summon();
      render(this.g.players[this.me].hand, replaced);
      await wait(1300);
    } else sfx.lock();
    el.classList.add('out');
    await wait(350);
    el.hidden = true;
    el.classList.remove('out');
    this.renderBoard(this.g.players);
  }

  private async countdown() {
    this.renderDecision();
    const el = $('#count', this.stage);
    el.hidden = false;
    const beat = async (txt: string, line: VoiceLine, voice: string, cls: string, ms: number) => {
      el.className = `count ${cls}`;
      el.innerHTML = `<i class="ring"></i><i class="ring r2"></i><b class="n">${txt}</b>`;
      // Le son et l'image partent au même instant : les fichiers sont coupés au début de la voix.
      if (!playVoice(line)) announce(voice);
      void el.offsetWidth;
      el.classList.add('show');
      const c = { x: 640, y: 330 };
      if (cls === 'go') {
        sfx.fight();
        this.fx.shake(28);
        this.fx.burst(c.x, c.y, '#ffd166', 90, 14);
        this.fx.burst(c.x, c.y, '#ff4d6d', 60, 11);
      } else {
        sfx.count();
        this.fx.shake(10);
        this.fx.burst(c.x, c.y, '#7a5cff', 30, 7);
      }
      await wait(ms);
    };
    await beat('3', '3', 'Three', 'c3', 950);
    if (this.quit()) return;
    await beat('2', '2', 'Two', 'c2', 950);
    if (this.quit()) return;
    await beat('1', '1', 'One', 'c1', 950);
    if (this.quit()) return;
    await beat('Fight!', 'fight', 'Fight!', 'go', 1000);
    el.hidden = true;
  }

  /** Abandon : défaite immédiate, dans tous les modes. */
  forfeit() {
    if (this.phase === 'over' || !this.g) return;
    this.g.winner = this.foe;
    this.forfeited = true;
    this.finish();
  }

  destroy() {
    this.coach?.destroy();
    cancelAnimationFrame(this.raf);
    removeEventListener('keydown', this.keyHandler);
    this.phase = 'over';
    try { window.speechSynthesis?.cancel(); } catch { /* rien */ }
  }

  // ---------------------------------------------------------------- layout

  private layout() {
    const slot = (id: string) => `<div class="slot" id="${id}"><div class="flip"><div class="back"></div><div class="front"></div></div></div>`;
    return `
    <canvas id="fx"></canvas>
    <section class="hpanel foe" id="foeHero"></section>
    <section class="hpanel me" id="myHero"></section>
    <section class="decks" id="decks"></section>
    <section class="board">
      <div class="row foe" id="foeUnits"></div>
      <div class="arena">
        <div class="act me" id="myPlay"></div>
        ${slot('mySlot')}
        <div class="vs">VS</div>
        ${slot('foeSlot')}
        <div class="act foe" id="foePlay"></div>
        <div class="banner" id="banner"></div>
        <div class="rt-big" id="rtBig"></div>
      </div>
      <div class="row me" id="myUnits"></div>
    </section>
    <section class="syms" id="syms"></section>
    <section class="side-r">
      <div class="clock" id="clock">
        <div class="time" id="time">3:00</div>
        <div class="round" id="roundNo"></div>
        <div class="rt" id="rt">
          <div class="rt-head"><span id="rtLabel">Choisis</span><b id="rtNum">9</b></div>
          <div class="rt-seg" id="rtSeg">${Array.from({ length: TIMING.choose + TIMING.reveal }, (_, i) => `<i class="${i < TIMING.choose ? 'c' : 'r'}"></i>`).join('')}</div>
        </div>
        <div class="sd" id="sd"></div>
      </div>
      <div class="side-bar">
        <div class="foe-hand" id="foeHand"></div>
        <button class="side-btn" id="gameSetBtn" title="Paramètres du son">${ICON_SOUND_ON}</button>
        <button class="side-btn forfeit-btn" id="forfeitBtn" title="Abandonner (Échap)">Abandonner</button>
      </div>
      <div class="peek" id="preview"></div>
    </section>
    <section class="hand" id="hand"></section>
    <div class="toast" id="toast"></div>
    <div class="intro" id="intro" hidden></div>
    <div class="mull" id="mull" hidden></div>
    <div class="count" id="count" hidden></div>`;
  }

  private bind() {
    const st = this.stage;
    st.addEventListener('click', e => {
      const el = e.target as HTMLElement;
      if (this.phase !== 'decide') return;
      const symBtn = el.closest<HTMLElement>('[data-sym]');
      const cardEl = el.closest<HTMLElement>('[data-hand]');
      const staged = el.closest<HTMLElement>('[data-staged]');
      const foeT = el.closest<HTMLElement>('#foeHero, #foeUnits [data-uid]');
      const trapBtn = el.closest<HTMLElement>('[data-trap]');
      if (trapBtn) {
        this.sel.trapSym = trapBtn.dataset.trap as Sym;
        sfx.select();
        this.renderDecision();
      } else if (staged) this.unpick(staged.dataset.staged as 'unit' | 'card');
      else if (symBtn) this.pickSym(symBtn.dataset.sym as Sym);
      else if (cardEl) this.pickCard(Number(cardEl.dataset.hand));
      else if (foeT) {
        const uid = foeT.dataset.uid;
        this.sel.target = uid ? { type: 'unit', uid: Number(uid) } : { type: 'hero' };
        if (this.sel.card !== undefined && this.whyBlocked(this.sel.card)) {
          this.sel.card = undefined;
          this.sel.trapSym = undefined;
        }
        sfx.click();
        this.renderDecision();
      } else if (el.closest('#ultBtn')) this.toggleUlt();
    });
    // Glisser-déposer : une unité de la main vers l'emplacement voulu, une autre carte vers la zone de carte,
    // et retour dans la main (on peut changer d'avis jusqu'à la fin du chrono).
    let drag: { i: number; from: 'hand' | 'unit' | 'card' } | null = null;
    const isUnitIdx = (i: number) => CARDS[this.g.players[this.me].hand[i]]?.kind === 'unit';
    const dropZone = (el: HTMLElement) => {
      if (!drag) return null;
      if (drag.from !== 'hand' && el.closest('#hand')) return el.closest<HTMLElement>('#hand');
      if (isUnitIdx(drag.i)) return el.closest<HTMLElement>('#myUnits .unit.empty[data-slot]');
      return el.closest<HTMLElement>('#myPlay');
    };
    const endDrag = () => { drag = null; st.classList.remove('dragging', 'drag-unit', 'drag-card', 'drag-back'); st.querySelectorAll('.over').forEach(x => x.classList.remove('over')); };
    st.addEventListener('dragstart', e => {
      const t = e.target as HTMLElement;
      const h = t.closest<HTMLElement>('[data-hand]'), sg = t.closest<HTMLElement>('[data-staged]');
      if (this.phase !== 'decide' || (!h && !sg)) { e.preventDefault(); return; }
      const from = sg ? sg.dataset.staged as 'unit' | 'card' : 'hand';
      const i = sg ? (from === 'unit' ? this.sel.unit : this.sel.card) : Number(h!.dataset.hand);
      if (i === undefined) { e.preventDefault(); return; }
      drag = { i, from };
      e.dataTransfer?.setData('text/plain', String(i));
      st.classList.add('dragging', isUnitIdx(i) ? 'drag-unit' : 'drag-card');
      if (from !== 'hand') st.classList.add('drag-back');
    });
    st.addEventListener('dragend', endDrag);
    st.addEventListener('dragover', e => {
      const z = dropZone(e.target as HTMLElement);
      if (z) { e.preventDefault(); z.classList.add('over'); }
    });
    st.addEventListener('dragleave', e => (e.target as HTMLElement).closest?.('.over')?.classList.remove('over'));
    st.addEventListener('drop', e => {
      const z = dropZone(e.target as HTMLElement);
      const d = drag;
      endDrag();
      if (!z || !d) return;
      e.preventDefault();
      if (z.id === 'hand') this.unpick(d.from as 'unit' | 'card');
      else if (z.dataset.slot !== undefined) this.pickCard(d.i, Number(z.dataset.slot));
      else if (this.sel.card !== d.i) this.pickCard(d.i);
    });
    // Inclinaison 3D des cartes sous la souris.
    st.addEventListener('pointermove', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.tilt');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ry', `${x * 18}deg`);
      el.style.setProperty('--rx', `${-y * 18}deg`);
      el.style.setProperty('--gx', `${(x + 0.5) * 100}%`);
      el.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
    });
    st.addEventListener('pointerover', e => {
      const c = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
      if (c) this.showPreview(c.dataset.card!);
    });
    st.addEventListener('pointerout', e => {
      const c = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
      if (c && !c.contains(e.relatedTarget as Node) && this.g) this.showPreview(null);
      const el = (e.target as HTMLElement).closest<HTMLElement>('.tilt');
      if (el && !el.contains(e.relatedTarget as Node)) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }
    });
    addEventListener('keydown', this.keyHandler);
  }

  private onKey(e: KeyboardEvent) {
    if (this.phase !== 'decide' || this.tuto) return;
    const k = e.key.toLowerCase();
    if (k === '1' || k === 'a') this.pickSym('R');
    else if (k === '2' || k === 'z') this.pickSym('P');
    else if (k === '3' || k === 'e') this.pickSym('S');
    else if (k === 'u') this.toggleUlt();
  }

  private toggleUlt() {
    if (this.g.players[this.me].ult < RULES.ultMax) return;
    this.sel.ult = !this.sel.ult;
    sfx.select();
    this.renderDecision();
  }

  private pickSym(s: Sym) {
    this.sel.sym = s;
    sfx.select();
    this.renderDecision();
  }

  /** Pourquoi la carte i ne peut pas être jouée, en tenant compte de l'autre carte déjà choisie. */
  private whyBlocked(i: number): string | null {
    const p = this.g.players[this.me];
    const why = cardBlockReason(this.g, this.me, i, this.sel.target);
    if (why) return why;
    const other = CARDS[p.hand[i]].kind === 'unit' ? this.sel.card : this.sel.unit;
    if (other !== undefined && other !== i && CARDS[p.hand[i]].cost + CARDS[p.hand[other]].cost > p.energy) return 'Pas assez d’énergie pour les deux cartes';
    return null;
  }

  /** Choisit une carte : une unité (sur l'emplacement voulu) ou une autre carte. Recliquer la remet en main. */
  private pickCard(i: number, slot?: number) {
    const p = this.g.players[this.me];
    const isUnit = CARDS[p.hand[i]].kind === 'unit';
    const cur = isUnit ? this.sel.unit : this.sel.card;
    if (cur === i && slot === undefined) { this.unpick(isUnit ? 'unit' : 'card'); return; }
    const why = this.whyBlocked(i);
    if (why) { this.toast(why); return; }
    if (isUnit) { this.sel.unit = i; this.sel.slot = freeSlot(p, slot); }
    else { this.sel.card = i; this.sel.trapSym = undefined; }
    sfx.select();
    this.renderDecision();
  }

  /** Remet dans la main l'unité ou la carte posée. */
  private unpick(kind: 'unit' | 'card') {
    if (kind === 'unit') { this.sel.unit = undefined; this.sel.slot = undefined; }
    else { this.sel.card = undefined; this.sel.trapSym = undefined; }
    sfx.click();
    this.renderDecision();
  }

  private toast(msg: string) {
    const t = $('#toast', this.stage);
    t.textContent = msg;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
  }

  // ---------------------------------------------------------------- rendering

  private renderHero(el: HTMLElement, p: PlayerState, side: Side) {
    const h = HEROES[p.hero];
    const pct = Math.max(0, p.hp / p.maxHp) * 100;
    const isMe = side === this.me;
    const ready = p.ult >= RULES.ultMax;
    const targeted = !isMe && this.phase === 'decide' && this.sel.target.type === 'hero';
    el.classList.toggle('targeted', targeted);
    el.classList.toggle('low', p.hp <= p.maxHp * 0.3);
    const hist = p.history.slice(-6);
    const extras = this.extras(p, isMe);
    el.innerHTML = `
      <div class="htop">
        <div class="portrait sym-${h.sym}"><div class="pic">${HERO_ICON[p.hero]}</div><span class="aff">${SYM_ICON[h.sym]}</span>
          <div class="ptip"><b>Passif · ${esc(h.name)}</b>${esc(h.passive)}</div></div>
        <div class="hinfo">
          <div class="hname">${esc(h.name)} <em>${isMe ? 'toi' : `bot ${this.diff}`}</em></div>
          <div class="hp"><i style="width:${pct}%"></i><span>${ICON_HEART}${Math.max(0, p.hp)} / ${p.maxHp}</span></div>
          <div class="energy" title="Énergie">${Array.from({ length: RULES.maxEnergy }, (_, i) => `<b class="${i < p.energy ? 'on' : ''}">${ICON_BOLT}</b>`).join('')}
            ${p.hero === 'assassin' && p.streak > 0 ? `<span class="tagx">Élan +${Math.min(3, p.streak)}</span>` : ''}</div>
        </div>
      </div>
      <button class="ultbar ${ready ? 'ready' : ''} ${isMe && this.sel.ult ? 'armed' : ''} ${isMe ? 'mine' : ''}" ${isMe ? 'id="ultBtn"' : 'tabindex="-1"'} title="${esc(h.ultText)}">
        <i style="width:${(p.ult / RULES.ultMax) * 100}%"></i>
        <span><b>${esc(h.ultName)}</b>${ready ? (isMe ? (this.sel.ult ? ' · activé' : ' · prêt (U)') : ' · prêt') : ` · ${p.ult} %`}</span>
      </button>
      ${extras ? `<div class="pips">${extras}</div>` : ''}
      <div class="hist"><small>Derniers coups</small>${hist.map(s => `<span class="chip sym-${s}" title="${SYM_NAME[s]}">${SYM_ICON[s]}</span>`).join('') || '<em>aucun</em>'}</div>
      ${targeted ? '<div class="reticle"></div>' : ''}`;
  }

  private unitHTML(u: Unit, side: Side) {
    const targeted = side === this.foe && this.phase === 'decide' && this.sel.target.type === 'unit' && this.sel.target.uid === u.uid;
    return `<div class="unit ${u.sym ? 'sym-' + u.sym : 'neutral'} ${targeted ? 'targeted' : ''} ${u.hp < u.maxHp ? 'hurt' : ''}" data-uid="${u.uid}" data-card="${u.defId}">
      <div class="face">
        <div class="uname">${esc(u.name)}</div>
        <div class="uart">${CARD_ICON[u.defId]}</div>
        <div class="ueff">${UNIT_EFFECT[u.ability]}</div>
      </div>
      ${u.sym ? `<div class="res" title="Résonance ${SYM_NAME[u.sym]}">${SYM_ICON[u.sym]}</div>` : '<div class="res guard" title="Garde">G</div>'}
      <div class="uhp">${Math.max(0, u.hp)}</div>
      ${targeted ? '<div class="reticle"></div>' : ''}</div>`;
  }

  /** Reliques et piège : petites pastilles, le détail est dans l'infobulle. */
  private extras(p: PlayerState, mine: boolean) {
    const relics = p.relics.map(r => `<span class="pip relic" title="${esc(CARDS[r].name)} : ${esc(CARDS[r].text)}">${CARD_ICON[r] ?? ''}<b>${esc(CARDS[r].name)}</b></span>`);
    const trap = p.trap ? `<span class="pip trap" title="${mine ? `Ton piège : ${SYM_NAME[p.trap]}` : 'Piège posé sur un symbole secret'}">${mine ? SYM_ICON[p.trap] : ''}<b>${mine ? `Piège ${SYM_NAME[p.trap]}` : 'Piège ?'}</b></span>` : '';
    return relics.join('') + trap;
  }

  private renderBoard(players: [PlayerState, PlayerState]) {
    const st = this.stage;
    this.renderHero($('#myHero', st), players[this.me], this.me);
    this.renderHero($('#foeHero', st), players[this.foe], this.foe);
    // Plateau : toujours 3 emplacements par joueur, les vides en pointillés.
    const units = (side: Side) => {
      const us: string[] = Array.from({ length: RULES.maxUnits }, (_, i) => `<div class="unit empty" data-slot="${i}"></div>`);
      players[side].units.forEach((u, k) => { us[u.slot ?? k] = this.unitHTML(u, side); });
      // Ton unité posée cette manche (pas encore révélée) : on peut la déplacer ou la reprendre.
      const sel = this.sel;
      if (side === this.me && this.phase === 'decide' && players === this.g.players && sel.unit !== undefined && sel.slot !== undefined && sel.slot >= 0) {
        const id = players[side].hand[sel.unit];
        if (id) us[sel.slot] = `<div class="unit ghost" draggable="true" data-staged="unit" data-card="${id}" title="Glisse-la ailleurs ou dans ta main">${cardHTML(id, 'mini')}</div>`;
      }
      return us.join('');
    };
    $('#myUnits', st).innerHTML = units(this.me);
    $('#foeUnits', st).innerHTML = units(this.foe);
    const fp = players[this.foe];
    const mp = players[this.me];
    const pile = (label: string, n: number, side: string, tip: string) => `<div class="pile ${side}" title="${tip}">
      <div class="stack">${Array.from({ length: Math.min(4, Math.max(1, Math.ceil(n / 3))) }, (_, k) => `<i style="--k:${k}"></i>`).join('')}<b style="--top:${Math.min(4, Math.max(1, Math.ceil(n / 3))) - 1}">${n}</b></div>
      <span>${label}</span></div>`;
    $('#decks', st).innerHTML = pile('Deck adverse', fp.deck.length, 'foe', `Adversaire : ${fp.deck.length} cartes dans son deck`)
      + pile('Ton deck', mp.deck.length, 'me', `Toi : ${mp.deck.length} cartes dans ton deck · ${mp.discard.length} à remélanger`);
    const fh = $('#foeHand', st);
    fh.title = `Adversaire : ${fp.hand.length} en main · ${fp.deck.length} au deck\nToi : ${mp.deck.length} au deck · ${mp.discard.length} à remélanger`;
    fh.innerHTML = `<div class="backs">${fp.hand.map(() => '<i></i>').join('')}</div><b>${fp.hand.length}</b>`;
  }

  /** Grand aperçu lisible de la carte survolée (main, unité, carte jouée), dans la colonne de droite. */
  private showPreview(id: string | null) {
    const el = $('#preview', this.stage);
    const sel = this.phase === 'decide' && this.sel.card !== undefined ? this.g.players[this.me].hand[this.sel.card] : null;
    const show = id ?? sel;
    // Carte qui demande un symbole (piège) : le choix se fait en grand ici, tant qu'on ne lit pas une autre carte.
    if (sel && CARDS[sel].needsSym && (!id || id === sel)) {
      el.innerHTML = `<div class="trap-pick" id="trapPick">
        <h3>${esc(CARDS[sel].name)}</h3>
        <p>Quel symbole l’adversaire va-t-il jouer ?</p>
        <div class="tp-row">${SYMS.map(s => `<button data-trap="${s}" class="tp sym-${s} ${this.sel.trapSym === s ? 'on' : ''}" title="${SYM_NAME[s]}">${SYM_ICON[s]}<b>${SYM_NAME[s]}</b></button>`).join('')}</div>
        <p class="tp-txt">${kwText(CARDS[sel].text)}</p></div>`;
      return;
    }
    el.innerHTML = show ? cardHTML(show, 'big') : '<p class="phint">Survole une carte pour la lire.</p>';
  }

  private renderDecision() {
    const st = this.stage;
    const p = this.g.players[this.me];
    this.renderBoard(this.g.players);

    $('#syms', st).innerHTML = SYMS.map((s, i) => `<button class="symcard tilt sym-${s} ${this.sel.sym === s ? 'picked' : ''}" data-sym="${s}" title="${SYM_NAME[s]} bat ${SYM_NAME[BEATEN[s]]} (touche ${i + 1})">
        <div class="face">${SYM_ICON[s]}<b>${SYM_NAME[s]}</b><kbd>${i + 1}</kbd></div></button>`).join('');

    $('#hand', st).innerHTML = p.hand.map((id, i) => {
      const picked = this.sel.card === i || this.sel.unit === i;
      const why = picked ? null : this.whyBlocked(i);
      return cardHTML(id, `${why ? 'blocked' : ''} ${picked ? 'picked staged' : ''}`, `draggable="${why || picked ? 'false' : 'true'}" data-hand="${i}" data-card="${id}" style="--i:${i};--n:${p.hand.length}" title="${why ? esc(why) : ''}"`);
    }).join('');

    // Ton plan se lit directement sur le terrain : ton symbole face visible, ta carte à côté.
    const card = this.sel.card !== undefined ? p.hand[this.sel.card] : null;
    this.setSlot('#mySlot', this.sel.sym ?? null, !!this.sel.sym, 'preview');
    $('#myPlay', st).innerHTML = card
      ? `<div class="staged-card" draggable="true" data-staged="card" title="Glisse-la dans ta main pour la reprendre">${this.playHTML(card, this.sel.target, this.me, this.sel.trapSym)}</div>`
      : '<div class="playzone">Glisse<br>une carte</div>';
    this.showPreview(null);
    this.coach?.check();
  }

  /** Carte jouée + cible, affichée à côté du symbole dans l'arène. */
  private playHTML(id: string, target: Target, side: Side, trapSym?: Sym) {
    const d = CARDS[id];
    let to = '';
    if (d.needsSym) to = side === this.me ? (trapSym ? `sur ${SYM_NAME[trapSym]}` : 'choisis un symbole') : '';
    else if (target.type === 'unit' && (d.kind === 'spell')) {
      const foe = this.g.players[side === this.me ? this.foe : this.me];
      to = `→ ${foe.units.find(u => u.uid === target.uid)?.name ?? 'héros'}`;
    }
    return `${cardHTML(id, 'mini', `data-card="${id}"`)}${to ? `<small>${esc(to)}</small>` : ''}`;
  }

  private setSlot(id: string, sym: Sym | null, flipped: boolean, state = '') {
    const slot = $(id, this.stage);
    slot.className = `slot ${state} ${sym ? 'sym-' + sym : ''}`;
    $('.front', slot).innerHTML = sym ? `${SYM_ICON[sym]}<b>${SYM_NAME[sym]}</b>` : '';
    slot.classList.toggle('flipped', flipped);
  }

  private banner(text: string, cls: string, ms = 900) {
    const b = $('#banner', this.stage);
    b.className = `banner ${cls}`;
    b.textContent = text;
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove('show'), ms);
  }

  // ---------------------------------------------------------------- flow

  private beginDecision(at: number) {
    this.phase = 'decide';
    this.sel = { target: { type: 'hero' }, ult: false };
    // Pas de rattrapage si l'onglet était en arrière-plan : on repart de maintenant.
    this.roundStart = Math.max(at, performance.now() - 200);
    this.lastTick = -1;
    const tr = this.tuto?.rounds[this.g.round - 1];
    tr?.setup?.(this.g);
    this.botChoice = tr ? tr.bot(this.g) : aiChoose(this.g, this.foe, this.diff, this.rng);
    this.setSlot('#foeSlot', null, false, 'waiting');
    $('#foePlay', this.stage).innerHTML = '';
    this.stage.classList.add('deciding');
    if (this.g.round === TIMING.rounds - TIMING.suddenDeathRounds + 1) {
      this.banner('Mort subite', 'info', 1400);
      this.onHeat(0.75);
    } else if (this.g.round === TIMING.rounds) this.banner('Dernière manche', 'info', 1400);
    this.renderDecision();
    if (tr) void this.tutoRound(tr.steps);
  }

  /** Temps figé pendant les étapes du tutoriel, puis la manche se résout presque tout de suite. */
  private async tutoRound(steps: TutoScript['outro']) {
    this.frozen = true;
    this.frozenAt = 0;
    await this.coach!.run(steps);
    if (this.quit()) return;
    this.frozenAt = TIMING.choose - 1.2;
    this.roundStart = performance.now() - this.frozenAt * 1000;
    this.frozen = false;
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.frozen) this.roundStart = performance.now() - this.frozenAt * 1000;
    const into = (performance.now() - this.roundStart) / 1000;
    const round = this.g.round;
    const left = timeLeft(round, this.phase === 'decide' ? into : TIMING.choose + Math.min(into - TIMING.choose, TIMING.reveal));
    const st = this.stage;
    const secs = Math.ceil(left);
    $('#time', st).textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
    $('#roundNo', st).textContent = `Manche ${Math.min(round, TIMING.rounds)} / ${TIMING.rounds}`;
    const sd = isSuddenDeath(round);
    $('#clock', st).classList.toggle('sudden', sd);
    $('#sd', st).textContent = sd ? 'Mort subite · dégâts ×1,5' : '';
    // Chrono de manche : 12 cases (9 de choix, 3 de révélation) qui s'éteignent une à une.
    const roundLen = TIMING.choose + TIMING.reveal;
    const t = Math.max(0, Math.min(into, roundLen));
    const deciding = this.phase === 'decide';
    const pickLeft = TIMING.choose - into;
    const hurry = deciding && pickLeft < 3;
    const segs = $('#rtSeg', st).children;
    for (let i = 0; i < segs.length; i++) segs[i].classList.toggle('off', i < Math.floor(t));
    const rt = $('#rt', st);
    rt.classList.toggle('hurry', hurry);
    rt.classList.toggle('reveal', !deciding);
    $('#rtLabel', st).textContent = deciding ? (hurry ? 'Vite !' : 'Choisis') : 'Révélation';
    $('#rtNum', st).textContent = String(Math.max(0, Math.ceil(deciding ? pickLeft : roundLen - t)));
    const big = $('#rtBig', st);
    const bigTxt = hurry && pickLeft > 0 ? String(Math.ceil(pickLeft)) : '';
    if (big.textContent !== bigTxt) {
      big.textContent = bigTxt;
      big.classList.remove('pop'); void big.offsetWidth; if (bigTxt) big.classList.add('pop');
    }
    if (!deciding) return;

    const sec = Math.ceil(pickLeft);
    if (pickLeft < 3.5 && sec !== this.lastTick) { this.lastTick = sec; sfx.tick(); }
    if (pickLeft <= 0) void this.resolve();
  };

  private async resolve() {
    this.phase = 'resolve';
    this.stage.classList.remove('deciding');
    this.showPreview(null);
    if (!this.sel.sym) {
      this.sel.sym = SYMS[Math.floor(Math.random() * 3)];
      this.toast('Temps écoulé : symbole au hasard');
    }
    sfx.lock();
    const mine: Choice = { sym: this.sel.sym, target: this.sel.target, card: this.sel.card, unit: this.sel.unit, slot: this.sel.slot, trapSym: this.sel.trapSym, ult: this.sel.ult };
    const choices: [Choice, Choice] = this.me === 0 ? [mine, this.botChoice!] : [this.botChoice!, mine];
    this.stats.syms[mine.sym]++;
    const steps = resolveRound(this.g, choices);
    $('#hand', this.stage).querySelectorAll('.picked').forEach(c => c.classList.add('played'));
    // Toutes les animations tiennent dans la révélation : la manche dure toujours 12 s.
    const total = steps.reduce((acc, s) => acc + baseDuration(s.ev), 0);
    this.speed = Math.min(1, ANIM_BUDGET / Math.max(1, total));
    await this.play(steps);
    if ((this.phase as string) === 'over') return; // partie quittée pendant la révélation
    if (this.g.winner !== null) {
      if (this.tuto) { await wait(600); await this.coach!.run(this.tuto.outro); }
      return this.finish();
    }
    const next = this.roundStart + (TIMING.choose + TIMING.reveal) * 1000;
    await wait(Math.max(0, next - performance.now()));
    if ((this.phase as string) === 'over') return;
    startRound(this.g);
    this.beginDecision(next);
  }

  private pause(ms: number) { return wait(ms * this.speed); }

  private targetEl(side: Side, t: Target): Element | null {
    const isMe = side === this.me;
    if (t.type === 'hero') return $(isMe ? '#myHero' : '#foeHero', this.stage);
    return this.stage.querySelector(`${isMe ? '#myUnits' : '#foeUnits'} [data-uid="${t.uid}"]`);
  }

  private async play(steps: Step[]) {
    for (const { ev, snap } of steps) {
      const d = baseDuration(ev);
      switch (ev.t) {
        case 'reveal': {
          const [a, b] = [ev.syms[this.me], ev.syms[this.foe]];
          this.setSlot('#mySlot', a, true);
          this.setSlot('#foeSlot', b, true);
          sfx.reveal();
          this.fx.shake(6);
          this.renderBoard(snap);
          await this.pause(d);
          break;
        }
        case 'card': {
          const side = ev.side === this.me ? 'me' : 'foe';
          const box = $(side === 'me' ? '#myPlay' : '#foePlay', this.stage);
          if (side === 'foe') box.innerHTML = this.playHTML(ev.cardId, this.botChoice!.target, this.foe);
          box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
          sfx.summon();
          this.renderBoard(snap);
          await this.pause(d);
          break;
        }
        case 'trap': {
          this.banner('Embuscade !', 'trap', 700);
          sfx.trap();
          await this.pause(d);
          break;
        }
        case 'ult': {
          const h = HEROES[ev.hero];
          this.banner(h.ultName, `ult ${ev.side === this.me ? 'me' : 'foe'}`, 900);
          sfx.ult();
          this.fx.shake(18);
          const c = this.fx.center($(ev.side === this.me ? '#myHero' : '#foeHero', this.stage));
          this.fx.burst(c.x, c.y, SYM_COLOR[h.sym], 60, 10);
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
            this.setSlot('#mySlot', ms, true, 'tie');
            this.setSlot('#foeSlot', fs, true, 'tie');
            this.stats.ties++;
          } else {
            const iWin = w === this.me;
            this.banner(ev.feint !== undefined ? (iWin ? 'Feinte gagnante' : 'Feinte adverse') : iWin ? 'Gagné' : 'Perdu', iWin ? 'win' : 'lose', 700);
            iWin ? sfx.win() : sfx.lose();
            this.setSlot('#mySlot', ms, true, iWin ? 'winner' : 'loser');
            this.setSlot('#foeSlot', fs, true, iWin ? 'loser' : 'winner');
            const c = this.fx.center($(iWin ? '#mySlot' : '#foeSlot', this.stage));
            this.fx.burst(c.x, c.y, SYM_COLOR[snap[w].history.at(-1)!], 40, 9);
            iWin ? this.stats.wins++ : this.stats.losses++;
          }
          await this.pause(d);
          break;
        }
        case 'damage': {
          const el = this.targetEl(ev.side, ev.target);
          if (el) {
            const c = this.fx.center(el);
            this.fx.float(c.x, c.y - 20, `-${ev.amount}`, ev.amount >= 8 ? 'dmg big' : 'dmg');
            this.fx.burst(c.x, c.y, ev.side === this.me ? '#ff4d6d' : '#ffd166', 10 + ev.amount * 3, 4 + ev.amount * 0.6);
            this.fx.shake(Math.min(26, 4 + ev.amount * 2));
            el.classList.remove('hit'); void (el as HTMLElement).offsetWidth; el.classList.add('hit');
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
          if (el) { const c = this.fx.center(el); this.fx.float(c.x, c.y - 20, `+${ev.amount}`, 'heal'); this.fx.burst(c.x, c.y, '#41e08a', 14, 3); }
          sfx.heal();
          this.renderBoard(snap);
          await this.pause(d);
          break;
        }
        case 'summon': {
          this.renderBoard(snap);
          this.stage.querySelector(`[data-uid="${ev.uid}"]`)?.classList.add('summoned');
          sfx.summon();
          await this.pause(d);
          break;
        }
        case 'death': {
          const el = this.stage.querySelector(`[data-uid="${ev.uid}"]`);
          if (el) { const c = this.fx.center(el); this.fx.burst(c.x, c.y, '#ffffff', 40, 8); el.classList.add('dying'); }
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
  }

  /** Fin du chrono : les PV des deux héros descendent ensemble, un par un ; le premier à 0 perd. */
  private async drain(snap: [PlayerState, PlayerState], hp: [number, number]) {
    this.banner('Temps écoulé', 'info', 1200);
    await wait(1100);
    const steps = Math.max(0, Math.min(hp[0], hp[1]));
    const tick = Math.max(45, Math.min(140, 1800 / Math.max(1, steps)));
    const view = structuredClone(snap) as [PlayerState, PlayerState];
    for (let k = 1; k <= steps; k++) {
      view[0].hp = hp[0] - k;
      view[1].hp = hp[1] - k;
      this.renderBoard(view);
      sfx.tick();
      await wait(tick);
    }
    const loser = hp[0] === hp[1] ? null : hp[0] < hp[1] ? 0 : 1;
    if (loser === null) { this.banner('Égalité', 'tie', 1200); sfx.tie(); }
    else {
      const el = $(loser === this.me ? '#myHero' : '#foeHero', this.stage);
      const c = this.fx.center(el);
      this.fx.burst(c.x, c.y, '#ffffff', 60, 10);
      this.fx.shake(20);
      sfx.hit(true);
    }
    await wait(900);
  }

  private finish() {
    if (this.phase === 'over') return;
    this.phase = 'over';
    cancelAnimationFrame(this.raf);
    this.onHeat(0);
    removeEventListener('keydown', this.keyHandler);
    const timeout = this.g.round >= TIMING.rounds && this.g.players.every(p => p.hp > 0);
    this.onEnd({
      winner: this.g.winner!, hero: this.hero, foe: this.foeHero, rounds: this.g.round,
      seconds: this.g.round * (TIMING.choose + TIMING.reveal), timeout: timeout && !this.forfeited, forfeit: this.forfeited, stats: this.stats,
    });
  }
}
