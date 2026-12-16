import { aiChoose, aiMulligan, type Difficulty } from '../engine/ai';
import { CARDS, HEROES } from '../engine/data';
import { cardBlockReason, freeSlot, isSuddenDeath, mulligan, newGame, resolveRound, startRound, timeLeft } from '../engine/engine';
import {
  RULES, SYMS, TIMING,
  type Choice, type GameEvent, type GameState, type HeroId, type PlayerState, type Side, type Step, type Sym, type Target, type Unit,
} from '../engine/types';
import { announce, loadVoices, playVoice, sfx, warmVoices, type VoiceLine } from './audio';
import { Fx } from './fx';
import { CARD_ICON, HERO_ICON, ICON_BOLT, ICON_HEART, ICON_SOUND_ON, SYM_ICON } from './icons';
import { Coach, type TutoCtx, type TutoScript } from './tutorial';
import { cardName, cardText, diffName, fromEngine, hero as heroTxt, keywords, symName, t } from '../i18n';
import type { OnlineLink } from '../net/match';
import { cardLore } from '../i18n/lore';
import type { UiKey } from '../i18n/fr';
import { heroPic } from './cosmetics';
import { LOOK, SPRITES, hasSprite, spriteHTML } from './sprites';
import { FRAMES } from './profile';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** Visuels générés par IA quand ils existent, sinon les anciennes icônes. */
const symArt = (s: Sym) => hasSprite(`sym-${s}`) ? spriteHTML(`sym-${s}`, 'ico sym-art') : SYM_ICON[s];
const boltArt = () => hasSprite('ico-energy') ? spriteHTML('ico-energy', 'ico bolt') : ICON_BOLT;
const heartArt = () => hasSprite('ico-heart') ? spriteHTML('ico-heart', 'ico heart') : ICON_HEART;
const SYM_COLOR: Record<Sym, string> = { R: '#ff9a3c', P: '#41e08a', S: '#ff4fa3' };
const BEATEN: Record<Sym, Sym> = { R: 'S', P: 'R', S: 'P' };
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
  /** Partie en ligne (contre un joueur). */
  online?: boolean;
  stats: { wins: number; losses: number; ties: number; dealt: number; syms: Record<Sym, number> };
}

interface Selection { sym?: Sym; target: Target; card?: number; unit?: number; slot?: number; trapSym?: Sym; ult: boolean }

/** Mots-clés (de la langue choisie) : en gras sur les cartes, définis dans la bulle du zoom de la collection. */
const kwRe = (k: string, flags: string) => new RegExp(`(^|[^\\p{L}])(${k})(?![\\p{L}])`, flags);
export const kwText = (s: string) => esc(s).replace(kwRe(Object.keys(keywords()).join('|'), 'gu'), '$1<b class="kw">$2</b>');
export const cardKeywords = (id: string) => Object.keys(keywords()).filter(k => kwRe(k, 'u').test(cardText(id)));

/** Finitions de mes cartes en main (collection du joueur) : classe CSS, ou '' pour la normale. */
let myFinish: (id: string) => string = () => '';
export function setCardFinishes(f: (id: string) => string) { myFinish = f; }

/** « 3, 2, 1, Fight! » : texte, voix, style et durée de chaque temps. */
const COUNT_BEATS: { txt: string; line: VoiceLine; voice: string; cls: string; ms: number }[] = [
  { txt: '3', line: '3', voice: 'Three', cls: 'c3', ms: 950 },
  { txt: '2', line: '2', voice: 'Two', cls: 'c2', ms: 950 },
  { txt: '1', line: '1', voice: 'One', cls: 'c1', ms: 950 },
  { txt: 'Fight!', line: 'fight', voice: 'Fight!', cls: 'go', ms: 1000 },
];
const COUNTDOWN_MS = COUNT_BEATS.reduce((a, b) => a + b.ms, 0);

export function cardHTML(id: string, extra = '', attrs = '') {
  const d = CARDS[id];
  const sym = d.unit?.sym ?? '';
  const kind = t(`kind.${d.kind}`);
  // Couleur : carte d'un héros = couleur du héros ; unité commune = gris neutre ; sinon couleur du type.
  const tint = d.hero ? `tint-${HEROES[d.hero].sym}` : d.unit ? 'tint-neutral' : '';
  // Full art : l'illustration pixel art remplit la carte, le texte n'apparaît qu'au survol.
  const art = hasSprite(id) ? spriteHTML(id, d.unit ? 'creature' : 'scene') : CARD_ICON[id] ?? '';
  return `<div class="card tilt k-${d.kind} ${sym ? 'sym-' + sym : ''} ${tint} ${hasSprite(id) ? 'has-art' : ''} ${extra}" ${attrs}>
    <div class="face"><div class="cost" title="${t('g.energy')}">${boltArt()}<b>${d.cost}</b></div>
    <div class="art">${art}</div>
    <div class="cname">${esc(cardName(id))}<small class="clore">${esc(cardLore(id))}</small></div>
    <div class="ctext">${kwText(cardText(id))}</div>
    <div class="ctag">${kind}</div>${d.unit ? `<div class="chp">${heartArt()}<b>${d.unit.hp}</b></div>` : ''}</div></div>`;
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
  /** Choix révélé de l'adversaire pour la manche qui s'anime (cible de sa carte). */
  private foeChoice: Choice | null = null;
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
    /** Portrait du joueur avec le skin choisi dans le deck (sinon le portrait de base). */
    private myPic = '',
    /** Identité du joueur pour le face-à-face : photo de profil, contour, pseudo et titre. En jeu, on montre le héros joué. */
    private ident?: { pic: string; name: string; title: string; frame: string },
    /** Partie en ligne : le serveur arbitre, l'adversaire est un joueur. */
    private net?: OnlineLink,
  ) {
    stage.innerHTML = this.layout();
    stage.classList.add('combat');
    if (SPRITES['card-back']) stage.style.setProperty('--card-back', `url("${SPRITES['card-back']}")`);
    this.fx = new Fx($<HTMLCanvasElement>('#fx', stage), stage);
    this.bind();
    if (tuto) {
      this.coach = new Coach(stage, () => this.tutoCtx());
      $('#forfeitBtn', stage).textContent = t('g.quitTuto');
    }
  }

  private tutoCtx(): TutoCtx {
    const h = this.g.players[this.me].hand, s = this.sel;
    return { sym: s.sym, target: s.target, ult: s.ult, trapSym: s.trapSym,
      card: s.card !== undefined ? h[s.card] : undefined, unit: s.unit !== undefined ? h[s.unit] : undefined };
  }

  async start() {
    if (this.net) return this.startOnline();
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
    $('#roundNo', this.stage).textContent = t('g.round', { r: 1, n: TIMING.rounds });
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

  /** Nom de l'adversaire : son pseudo en ligne, sinon le bot et sa difficulté. */
  private foeName() { return this.net ? this.net.foe()?.username ?? '?' : t('g.bot', { d: diffName(this.diff) }); }

  /** Identité de l'adversaire en ligne pour le face-à-face. */
  private foeIdent() {
    const f = this.net?.foe();
    if (!f) return undefined;
    const key = `ti.${f.title}` as UiKey, title = f.title ? t(key) : '';
    return { pic: heroPic(f.avatar_hero, f.avatar_skin ?? undefined), name: f.username, title: title === key ? '' : title, frame: FRAMES.some(x => x.id === f.frame) ? f.frame! : 'none' };
  }

  /** Partie en ligne : même déroulé, mais calé sur l'horloge du serveur (on peut aussi rejoindre en cours de route). */
  private async startOnline() {
    const net = this.net!;
    this.me = net.me;
    this.foe = this.me === 0 ? 1 : 0;
    this.g = structuredClone(net.state());
    this.onHeat(0);
    this.stage.classList.add('pregame');
    warmVoices();
    const voices = loadVoices();
    $('#roundNo', this.stage).textContent = t('g.round', { r: this.g.round, n: TIMING.rounds });
    this.renderBoard(this.g.players);
    if (net.phase() === 'mulligan') {
      if (performance.now() < net.mullEnd() - 7000) await this.intro();
      if (this.quit()) return;
      await this.mulliganStep();
    }
    if (this.quit()) return;
    const r1 = net.roundStartAt(this.g.round);
    // Les voix ont un peu de temps pour charger, sans jamais retarder le décompte.
    await Promise.race([voices, wait(Math.min(1500, Math.max(0, (r1 ?? 0) - performance.now() - COUNTDOWN_MS)))]);
    if (this.quit()) return;
    // Le « 3, 2, 1, Fight! » se termine pile au début de la manche 1. S'il reste moins de 3,85 s
    // (réseau lent), on le prend en cours de route : « 2, 1, Fight! » ou « 1, Fight! ».
    if (this.g.round === 1 && r1 !== null) {
      const left = r1 - performance.now();
      const skip = COUNT_BEATS.findIndex((_, i) => left >= COUNT_BEATS.slice(i).reduce((a, b) => a + b.ms, 0));
      if (skip >= 0) {
        await wait(left - COUNT_BEATS.slice(skip).reduce((a, b) => a + b.ms, 0));
        if (this.quit()) return;
        await this.countdown(skip);
      }
    }
    if (this.quit()) return;
    this.stage.classList.remove('pregame');
    const at = net.roundStartAt(this.g.round) ?? performance.now();
    if (at > performance.now()) await wait(at - performance.now());
    if (this.quit()) return;
    this.beginDecision(at);
    this.loop();
  }

  // ---------------------------------------------------------------- avant-partie

  private async intro() {
    const side = (id: HeroId, cls: string, who: string) => {
      const h = HEROES[id], ht = heroTxt(id), me = cls === 'me' ? this.ident : this.foeIdent();
      return `<div class="vs-side ${cls} sym-${h.sym}${me ? ' ident' : ''}">
        <div class="vs-pic${me ? ` av fr-${me.frame}` : ''}${!me && hasSprite(id) ? ' spr' : ''}">${me ? me.pic : hasSprite(id) ? spriteHTML(id) : cls === 'me' && this.myPic ? this.myPic : HERO_ICON[id]}</div>
        ${me ? `<div class="vs-name">${esc(me.name)}</div><div class="vs-who">${esc(me.title) || '&nbsp;'}</div>`
          : `<div class="vs-who">${who}</div><div class="vs-name">${esc(ht.name)}</div>`}
        <div class="vs-aff">${me ? `${esc(ht.name)} · ` : ''}${symArt(h.sym)}${symName(h.sym)} · ${t('hp', { hp: h.hp })}</div>
      </div>`;
    };
    const el = $('#intro', this.stage);
    el.innerHTML = `${side(this.hero, 'me', t('g.you'))}<div class="vs-mid">VS</div>${side(this.foeHero, 'foe', this.foeName())}`;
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
    const foe = HEROES[this.foeHero], foeTxt = heroTxt(this.foeHero);
    const render = (hand: string[], fresh: number[] = []) => {
      el.querySelector('.mcards')!.innerHTML = hand.map((id, i) =>
        `<button class="mcard ${out.has(i) ? 'out' : ''} ${fresh.includes(i) ? 'fresh' : ''}" data-m="${i}">${cardHTML(id)}<span class="mx">${t('g.mull.replace')}</span></button>`).join('');
    };
    el.innerHTML = `<h2>${t('g.mull.title')}</h2>
      <p>${t('g.mull.text')}</p>
      <div class="mcards"></div>
      <p class="mfoe">${t('g.mull.foe')} <b>${esc(foeTxt.name)}</b> ${symArt(foe.sym)} ${esc(foeTxt.passive)}</p>
      <button class="btn play" id="mOk">${t('g.mull.go')}</button>
      <div class="mtime"><i></i></div>`;
    render(this.g.players[this.me].hand);
    el.hidden = false;

    await new Promise<void>(done => {
      const end = this.net ? this.net.mullEnd() : performance.now() + RULES.mulliganSeconds * 1000;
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

    let replaced: number[];
    let showFor = 1300;
    $('#mOk', el).remove();
    $('.mtime', el).remove();
    if (this.net) {
      // En ligne : le serveur remplace les cartes quand les deux joueurs ont choisi (ou au chrono).
      const wait = document.createElement('p');
      wait.className = 'mwait';
      wait.textContent = t('net.waitFoe');
      el.appendChild(wait);
      try { await this.net.submitMulligan([...out]); } catch { /* trop tard : on garde la main */ }
      replaced = await this.net.waitRounds();
      if (this.quit()) return;
      wait.remove();
      this.g = structuredClone(this.net.state());
      // Le décompte de la manche 1 passe avant l'animation des cartes remplacées.
      const r1 = this.net.roundStartAt(1);
      showFor = r1 === null ? 0 : Math.min(1300, Math.max(0, r1 - COUNTDOWN_MS - 400 - performance.now()));
    } else {
      replaced = mulligan(this.g, this.me, [...out]);
      mulligan(this.g, this.foe, aiMulligan(this.g, this.foe));
    }
    out.clear();
    if (replaced.length) {
      sfx.summon();
      render(this.g.players[this.me].hand, replaced);
      await wait(showFor);
    } else sfx.lock();
    el.classList.add('out');
    await wait(350);
    el.hidden = true;
    el.classList.remove('out');
    this.renderBoard(this.g.players);
  }

  private async countdown(skip = 0) {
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
    for (const b of COUNT_BEATS.slice(skip)) {
      await beat(b.txt, b.line, b.voice, b.cls, b.ms);
      if (this.quit()) return;
    }
    el.hidden = true;
  }

  /** Abandon : défaite immédiate, dans tous les modes. */
  forfeit() {
    if (this.phase === 'over' || !this.g) return;
    if (this.net) void this.net.forfeit();
    this.g.winner = this.foe;
    this.forfeited = true;
    this.finish();
  }

  destroy() {
    this.stage.classList.remove('combat');
    this.stage.style.removeProperty('--card-back');
    this.coach?.destroy();
    cancelAnimationFrame(this.raf);
    removeEventListener('keydown', this.keyHandler);
    this.phase = 'over';
    try { window.speechSynthesis?.cancel(); } catch { /* rien */ }
  }

  // ---------------------------------------------------------------- layout

  /** Un personnage du terrain : ombre au sol, corps (actions : attaque, coup reçu, mort…), respiration au repos. */
  private actorHTML(id: string, side: Side) {
    const look = LOOK[id] ?? { h: 130 };
    const delay = -((id.length * 0.37 + side * 0.5) % 1.7);
    return `<div class="actor ${side === this.me ? 'me' : 'foe'} ${look.float ? 'floaty' : ''}" style="--h:${look.h}px;--br:${look.breath ?? 1.6}s;--d:${delay.toFixed(2)}s">
      <i class="shadow"></i><div class="body"><div class="idle">${spriteHTML(id, 'spr')}</div></div></div>`;
  }

  private layout() {
    const slot = (id: string) => `<div class="slot" id="${id}"><div class="flip"><div class="back"></div><div class="front"></div></div></div>`;
    const spots = '<div class="unit spot p0"></div><div class="unit spot p1"></div><div class="unit spot p2"></div>';
    return `
    <div class="scene${hasSprite('arena') ? ' painted' : ''}">
      ${hasSprite('arena') ? spriteHTML('arena', 'backdrop') : '<i class="sky"></i><i class="hills"></i>'}
      <i class="floor"></i><i class="haze"></i>
    </div>
    <section class="field">
      <div class="fighter me" id="myHero">${this.actorHTML(this.hero, this.me)}</div>
      <div class="fighter foe" id="foeHero">${this.actorHTML(this.foeHero, this.foe)}</div>
      <div class="squad me" id="myUnits">${spots}</div>
      <div class="squad foe" id="foeUnits">${spots}</div>
    </section>
    <canvas id="fx"></canvas>
    <section class="hud me" id="myHud"></section>
    <section class="hud foe" id="foeHud"></section>
    <section class="board">
      <div class="arena">
        <div class="act me" id="myPlay"></div>
        ${slot('mySlot')}
        <div class="vs">VS</div>
        ${slot('foeSlot')}
        <div class="act foe" id="foePlay"></div>
        <div class="banner" id="banner"></div>
        <div class="rt-big" id="rtBig"></div>
      </div>
    </section>
    <section class="syms" id="syms"></section>
    <section class="decks" id="decks"></section>
    <section class="side-r">
      <div class="clock" id="clock">
        <div class="time" id="time">3:00</div>
        <div class="round" id="roundNo"></div>
        <div class="rt" id="rt">
          <div class="rt-head"><span id="rtLabel">${t('g.choose')}</span><b id="rtNum">9</b></div>
          <div class="rt-seg" id="rtSeg">${Array.from({ length: TIMING.choose + TIMING.reveal }, (_, i) => `<i class="${i < TIMING.choose ? 'c' : 'r'}"></i>`).join('')}</div>
        </div>
        <div class="sd" id="sd"></div>
      </div>
      <div class="side-bar">
        <button class="side-btn" id="gameSetBtn" title="${t('g.soundSet')}">${ICON_SOUND_ON}</button>
        <button class="side-btn forfeit-btn" id="forfeitBtn" title="${t('g.forfeitTip')}">${t('g.forfeit')}</button>
      </div>
    </section>
    <div class="foe-hand" id="foeHand"></div>
    <div class="peek" id="preview"></div>
    <div class="hint" id="hint"></div>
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
      else if (this.sel.unit !== undefined && el.closest('#myUnits .unit.empty[data-slot]')) {
        // Déplacer l'unité posée : un simple clic sur un autre emplacement libre.
        this.pickCard(this.sel.unit, Number(el.closest<HTMLElement>('#myUnits .unit.empty[data-slot]')!.dataset.slot));
      }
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
    // et retour dans la main (on peut changer d'avis jusqu'à la fin du chrono). Le clic marche aussi :
    // un appui sans mouvement reste un clic. Fait main avec les « pointer events » (et pas le glisser-déposer
    // du navigateur) pour marcher pareil à la souris, au doigt et au stylet, avec une carte qui suit le curseur.
    type Drag = { i: number; from: 'hand' | 'unit' | 'card'; src: HTMLElement; id: number; x0: number; y0: number; dx: number; dy: number;
      ghost?: HTMLElement; zone?: HTMLElement | null; lx: number; rot: number };
    let drag: Drag | null = null;
    let swallowClick = false;
    const isUnitIdx = (i: number) => CARDS[this.g.players[this.me].hand[i]]?.kind === 'unit';
    const dropZone = (el: Element | null) => {
      if (!drag || !el) return null;
      let z: HTMLElement | null = null;
      if (drag.from !== 'hand' && el.closest('#hand')) z = el.closest<HTMLElement>('#hand');
      else if (isUnitIdx(drag.i)) z = el.closest<HTMLElement>('#myUnits .unit.empty[data-slot]');
      else z = el.closest<HTMLElement>('#myPlay');
      return z && (!this.coach || this.coach.allows(z)) ? z : null;
    };
    /** Position du pointeur en pixels de la scène (1280x720, quelle que soit la taille de la fenêtre). */
    const toStage = (e: PointerEvent) => {
      const r = st.getBoundingClientRect(), k = r.width / 1280 || 1;
      return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    };
    const place = (d: Drag, x: number, y: number) => {
      // La carte penche dans le sens du mouvement, comme tenue du bout des doigts.
      d.rot = d.rot * 0.7 + Math.max(-16, Math.min(16, (x - d.lx) * 0.9)) * 0.3;
      d.lx = x;
      d.ghost!.style.transform = `translate(${x - d.dx}px, ${y - d.dy}px) rotate(${d.rot.toFixed(1)}deg) scale(1.12)`;
    };
    const startDrag = (d: Drag, e: PointerEvent) => {
      const id = this.g.players[this.me].hand[d.i];
      const r = d.src.getBoundingClientRect(), sr = st.getBoundingClientRect(), k = sr.width / 1280 || 1;
      const g = document.createElement('div');
      g.className = 'hand drag-ghost';
      g.innerHTML = cardHTML(id, myFinish(id), 'style="--i:0;--n:1"');
      st.append(g);
      d.ghost = g;
      // On garde l'endroit où la carte a été attrapée (centrée si on la sort d'un emplacement de taille différente).
      const p = toStage(e);
      d.dx = d.from === 'hand' ? Math.max(0, Math.min(124, (e.clientX - r.left) / k)) : 62;
      d.dy = d.from === 'hand' ? Math.max(0, Math.min(172, (e.clientY - r.top) / k)) : 86;
      d.lx = p.x;
      g.style.transformOrigin = `${d.dx}px ${d.dy}px`;
      place(d, p.x, p.y);
      d.src.classList.add('lifted');
      st.classList.add('dragging', isUnitIdx(d.i) ? 'drag-unit' : 'drag-card');
      if (d.from !== 'hand') st.classList.add('drag-back');
      try { st.setPointerCapture(d.id); } catch { /* pointeur déjà relâché */ }
      this.showPreview(id);
      sfx.click();
    };
    const clearZones = () => st.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
    const endDrag = (drop: boolean) => {
      const d = drag;
      drag = null;
      if (!d) return;
      try { st.releasePointerCapture(d.id); } catch { /* rien */ }
      if (!d.ghost) return;
      swallowClick = true;
      st.classList.remove('dragging', 'drag-unit', 'drag-card', 'drag-back');
      clearZones();
      const z = drop && this.phase === 'decide' ? d.zone : null;
      let ok = false;
      if (z) {
        if (z.id === 'hand') { this.unpick(d.from as 'unit' | 'card'); ok = true; }
        else if (z.dataset.slot !== undefined) ok = this.pickCard(d.i, Number(z.dataset.slot));
        else ok = this.sel.card === d.i || this.pickCard(d.i);
      }
      const g = d.ghost;
      if (ok) { g.remove(); return; }
      // Lâchée hors d'une zone valable : la carte revient d'elle-même à sa place.
      d.src.classList.remove('lifted');
      const back = d.src.isConnected ? d.src.getBoundingClientRect() : null, sr = st.getBoundingClientRect(), k = sr.width / 1280 || 1;
      g.classList.add('returning');
      if (back) g.style.transform = `translate(${(back.left - sr.left) / k}px, ${(back.top - sr.top) / k}px) rotate(0deg) scale(1)`;
      else g.style.opacity = '0';
      setTimeout(() => g.remove(), 220);
    };
    st.addEventListener('pointerdown', e => {
      swallowClick = false;
      if (this.phase !== 'decide' || e.button !== 0 || drag) return;
      const t = e.target as HTMLElement;
      const h = t.closest<HTMLElement>('#hand [data-hand]'), sg = t.closest<HTMLElement>('[data-staged]');
      if (!h && !sg) return;
      const from = sg ? sg.dataset.staged as 'unit' | 'card' : 'hand';
      const i = sg ? (from === 'unit' ? this.sel.unit : this.sel.card) : Number(h!.dataset.hand);
      if (i === undefined) return;
      drag = { i, from, src: (h ?? sg)!, id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, lx: 0, rot: 0 };
    });
    st.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.ghost) {
        // Moins de 8 px : c'est encore un clic (une main qui tremble ne doit pas lancer un glisser).
        if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
        if (this.phase !== 'decide') { drag = null; return; }
        startDrag(drag, e);
      }
      e.preventDefault();
      const p = toStage(e);
      place(drag, p.x, p.y);
      const z = dropZone(document.elementFromPoint(e.clientX, e.clientY));
      if (z !== drag.zone) { clearZones(); z?.classList.add('over'); if (z) sfx.tick(); drag.zone = z; }
    });
    st.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) endDrag(true); });
    st.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) endDrag(false); });
    // Le clic qui suit un glisser ne doit pas aussi « cliquer » la carte.
    st.addEventListener('click', e => { if (swallowClick) { swallowClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
    // Pas de glisser-déposer natif du navigateur sur la scène (il couperait les événements du pointeur).
    st.addEventListener('dragstart', e => e.preventDefault());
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
      // Cartes en main : leur texte s'affiche sur la carte elle-même au survol.
      if (c && !c.closest('#hand')) this.showPreview(c.dataset.card!);
    });
    st.addEventListener('pointerout', e => {
      const c = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
      if (c && !c.contains(e.relatedTarget as Node) && this.g && !st.classList.contains('dragging')) this.showPreview(null);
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
    if (why) return fromEngine(why);
    const other = CARDS[p.hand[i]].kind === 'unit' ? this.sel.card : this.sel.unit;
    if (other !== undefined && other !== i && CARDS[p.hand[i]].cost + CARDS[p.hand[other]].cost > p.energy) return t('g.noEnergyBoth');
    return null;
  }

  /** Choisit une carte : une unité (sur l'emplacement voulu) ou une autre carte. Recliquer la remet en main. */
  private pickCard(i: number, slot?: number): boolean {
    const p = this.g.players[this.me];
    const isUnit = CARDS[p.hand[i]].kind === 'unit';
    const cur = isUnit ? this.sel.unit : this.sel.card;
    if (cur === i && slot === undefined) { this.unpick(isUnit ? 'unit' : 'card'); return true; }
    const why = this.whyBlocked(i);
    if (why) { this.toast(why); return false; }
    if (isUnit) { this.sel.unit = i; this.sel.slot = freeSlot(p, slot); }
    else { this.sel.card = i; this.sel.trapSym = undefined; }
    sfx.select();
    this.renderDecision();
    return true;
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

  /** Bandeau du haut (façon jeu de combat) + état du personnage sur le terrain. */
  private renderHero(el: HTMLElement, p: PlayerState, side: Side) {
    const h = HEROES[p.hero], ht = heroTxt(p.hero);
    const pct = Math.max(0, p.hp / p.maxHp) * 100;
    const isMe = side === this.me;
    const ready = p.ult >= RULES.ultMax;
    const targeted = !isMe && this.phase === 'decide' && this.sel.target.type === 'hero';
    const fighter = $(isMe ? '#myHero' : '#foeHero', this.stage);
    fighter.classList.toggle('targeted', targeted);
    fighter.classList.toggle('low', p.hp <= p.maxHp * 0.3);
    fighter.classList.toggle('ko', p.hp <= 0);
    if (!fighter.querySelector('.reticle') !== !targeted) {
      if (targeted) fighter.insertAdjacentHTML('beforeend', '<div class="reticle"></div>');
      else fighter.querySelector('.reticle')?.remove();
    }
    el.classList.toggle('low', p.hp <= p.maxHp * 0.3);
    const hist = p.history.slice(-5);
    const extras = this.extras(p, isMe);
    const ultPct = Math.round((p.ult / RULES.ultMax) * 100);
    el.innerHTML = `
      <div class="portrait sym-${h.sym}"><div class="pic">${hasSprite(p.hero) ? spriteHTML(p.hero, 'face') : isMe && this.myPic ? this.myPic : HERO_ICON[p.hero]}</div>
        <div class="ptip"><b>${t('g.passive', { name: esc(ht.name) })}</b>${esc(ht.passive)}</div></div>
      <div class="hinfo">
        <div class="hname"><b>${esc(ht.name)}</b> <em>${isMe ? t('g.youLow') : this.net ? esc(this.foeName()) : t('g.botLow', { d: diffName(this.diff) })}</em></div>
        <div class="hp"><i style="width:${pct}%"></i><span>${Math.max(0, p.hp)}</span></div>
        <div class="hrow">
          <div class="energy" title="${t('g.energy')}">${Array.from({ length: RULES.maxEnergy }, (_, i) => `<b class="${i < p.energy ? 'on' : ''}">${boltArt()}</b>`).join('')}
            ${p.hero === 'assassin' && p.streak > 0 ? `<span class="tagx">${t('g.momentum', { n: Math.min(3, p.streak) })}</span>` : ''}</div>
          ${extras ? `<div class="pips">${extras}</div>` : ''}
          <div class="hist" title="${t('g.lastMoves')}">${hist.map(s => `<span class="chip sym-${s}" title="${symName(s)}">${symArt(s)}</span>`).join('')}</div>
        </div>
      </div>
      <button class="ultbar ${ready ? 'ready' : ''} ${isMe && this.sel.ult ? 'armed' : ''} ${isMe ? 'mine' : ''}" ${isMe ? 'id="ultBtn"' : 'tabindex="-1"'} style="--u:${ultPct}%"
        title="${esc(ht.ultName)} : ${esc(ht.ultText)}${ready && isMe ? ` (${t('g.ult.readyKey')})` : ''}"><span>${ready ? (isMe && this.sel.ult ? '✓' : 'ULT') : `${ultPct}%`}</span></button>`;
  }

  /** Une créature sur le terrain : créée une seule fois (pour ne pas couper ses animations), puis mise à jour. */
  private syncUnit(el: HTMLElement, u: Unit, side: Side) {
    const targeted = side === this.foe && this.phase === 'decide' && this.sel.target.type === 'unit' && this.sel.target.uid === u.uid;
    if (el.dataset.uid !== String(u.uid)) {
      el.dataset.uid = String(u.uid);
      el.dataset.card = u.defId;
      delete el.dataset.slot;
      delete el.dataset.staged;
      el.innerHTML = `${this.actorHTML(u.defId, side)}
        <div class="utag">${u.sym ? `<span class="res" title="${t('g.resonance', { sym: symName(u.sym) })}">${symArt(u.sym)}</span>` : `<span class="res guard" title="${t('g.guard')}">${t('g.guardLetter')}</span>`}
        <span class="uhp">${heartArt()}<b></b></span><span class="ueff">${esc(t(`g.unit.${u.ability}`).split(/[:：]/).pop()!.trim())}</span></div>`;
    }
    el.className = `unit spot ${el.className.match(/p\d/)![0]} ${u.sym ? 'sym-' + u.sym : 'neutral'} ${targeted ? 'targeted' : ''} ${u.hp < u.maxHp ? 'hurt' : ''}`;
    el.title = `${cardName(u.defId)} · ${t(`g.unit.${u.ability}`)}`;
    $('.uhp b', el).textContent = String(Math.max(0, u.hp));
    el.querySelector('.reticle')?.remove();
    if (targeted) el.insertAdjacentHTML('beforeend', '<div class="reticle"></div>');
  }

  private clearSpot(el: HTMLElement, pos: number) {
    for (const k of ['uid', 'card', 'staged']) delete el.dataset[k];
    el.removeAttribute('title');
    el.dataset.slot = String(pos);
    el.className = `unit spot p${pos} empty`;
    el.innerHTML = '<i class="rune"></i>';
  }

  /** Reliques et piège : petites pastilles, le détail est dans l'infobulle. */
  private extras(p: PlayerState, mine: boolean) {
    const relics = p.relics.map(r => `<span class="pip relic" title="${esc(cardName(r))}${t('colon')}${esc(cardText(r))}">${CARD_ICON[r] ?? ''}<b>${esc(cardName(r))}</b></span>`);
    const trap = p.trap ? `<span class="pip trap" title="${mine ? t('g.myTrap', { sym: symName(p.trap) }) : t('g.foeTrapTip')}">${mine ? symArt(p.trap) : ''}<b>${mine ? t('g.trapOn', { sym: symName(p.trap) }) : t('g.trapHidden')}</b></span>` : '';
    return relics.join('') + trap;
  }

  private renderBoard(players: [PlayerState, PlayerState]) {
    const st = this.stage;
    this.renderHero($('#myHud', st), players[this.me], this.me);
    this.renderHero($('#foeHud', st), players[this.foe], this.foe);
    // Terrain : 3 emplacements par joueur, en profondeur devant le héros.
    for (const side of [this.me, this.foe] as Side[]) {
      const spots = [...$(side === this.me ? '#myUnits' : '#foeUnits', st).children] as HTMLElement[];
      const sel = this.sel;
      const staged = side === this.me && this.phase === 'decide' && players === this.g.players && sel.unit !== undefined && sel.slot !== undefined && sel.slot >= 0
        ? players[side].hand[sel.unit] : undefined;
      spots.forEach((el, pos) => {
        const u = players[side].units.find((x, k) => (x.slot ?? k) === pos);
        if (u) return this.syncUnit(el, u, side);
        if (staged && sel.slot === pos) {
          // Ton unité posée cette manche (pas encore révélée) : on peut la déplacer ou la reprendre.
          if (el.dataset.staged === 'unit' && el.dataset.card === staged) return;
          this.clearSpot(el, pos);
          delete el.dataset.slot;
          el.className = `unit spot p${pos} ghost`;
          el.dataset.staged = 'unit';
          el.dataset.card = staged;
          el.title = t('g.ghostTip');
          el.innerHTML = this.actorHTML(staged, side);
          return;
        }
        if (el.dataset.slot !== String(pos) || el.dataset.uid || el.dataset.staged) this.clearSpot(el, pos);
      });
    }
    const fp = players[this.foe];
    const mp = players[this.me];
    const pile = (label: string, n: number, side: string, tip: string) => `<div class="pile ${side}" title="${tip}">
      <div class="stack">${Array.from({ length: Math.min(4, Math.max(1, Math.ceil(n / 3))) }, (_, k) => `<i style="--k:${k}"></i>`).join('')}<b style="--top:${Math.min(4, Math.max(1, Math.ceil(n / 3))) - 1}">${n}</b></div>
      <span>${label}</span></div>`;
    $('#decks', st).innerHTML = pile(t('g.foeDeck'), fp.deck.length, 'foe', t('g.foeDeckTip', { n: fp.deck.length }))
      + pile(t('g.myDeck'), mp.deck.length, 'me', t('g.myDeckTip', { n: mp.deck.length, d: mp.discard.length }));
    const fh = $('#foeHand', st);
    fh.title = t('g.foeHandTip', { h: fp.hand.length, n: fp.deck.length, m: mp.deck.length, d: mp.discard.length });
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
        <h3>${esc(cardName(sel))}</h3>
        <p>${t('g.trapAsk')}</p>
        <div class="tp-row">${SYMS.map(s => `<button data-trap="${s}" class="tp sym-${s} ${this.sel.trapSym === s ? 'on' : ''}" title="${symName(s)}">${symArt(s)}<b>${symName(s)}</b></button>`).join('')}</div>
        <p class="tp-txt">${kwText(cardText(sel))}</p></div>`;
      return;
    }
    el.innerHTML = show && !(show === sel && !id) ? cardHTML(show, 'big show-text') : '';
  }

  private renderDecision() {
    const st = this.stage;
    const p = this.g.players[this.me];
    this.renderBoard(this.g.players);

    $('#syms', st).innerHTML = SYMS.map((s, i) => `<button class="symcard tilt sym-${s} ${this.sel.sym === s ? 'picked' : ''}" data-sym="${s}" title="${t('g.beats', { a: symName(s), b: symName(BEATEN[s]), n: i + 1 })}">
        <div class="face">${symArt(s)}<b>${symName(s)}</b><kbd>${i + 1}</kbd></div></button>`).join('');

    $('#hand', st).innerHTML = p.hand.map((id, i) => {
      const picked = this.sel.card === i || this.sel.unit === i;
      const why = picked ? null : this.whyBlocked(i);
      return cardHTML(id, `${why ? 'blocked' : ''} ${picked ? 'picked staged' : ''} ${myFinish(id)}`, `data-hand="${i}" data-card="${id}" style="--i:${i};--n:${p.hand.length}" title="${why ? esc(why) : ''}"`);
    }).join('');

    // Une seule consigne à la fois, juste au-dessus de la main.
    const hint = !this.sel.sym ? t('g.hint.sym') : this.sel.unit !== undefined ? t('g.hint.unit') : this.sel.card !== undefined ? t('g.hint.ready') : t('g.hint.card');
    $('#hint', st).textContent = hint;
    $('#hint', st).classList.toggle('urgent', !this.sel.sym);
    // Ton plan se lit directement sur le terrain : ton symbole face visible, ta carte à côté.
    const card = this.sel.card !== undefined ? p.hand[this.sel.card] : null;
    this.setSlot('#mySlot', this.sel.sym ?? null, !!this.sel.sym, 'preview');
    $('#myPlay', st).innerHTML = card
      ? `<div class="staged-card" data-staged="card" title="${t('g.stagedTip')}">${this.playHTML(card, this.sel.target, this.me, this.sel.trapSym)}</div>`
      : `<div class="playzone">${t('g.dropZone')}</div>`;
    this.showPreview(null);
    this.coach?.check();
    if (this.net && this.phase === 'decide') {
      const s = this.sel;
      this.net.sendChoice(this.g.round, { sym: s.sym, target: s.target, card: s.card, unit: s.unit, slot: s.slot, trapSym: s.trapSym, ult: s.ult || undefined });
    }
  }

  /** Carte jouée + cible, affichée à côté du symbole dans l'arène. */
  private playHTML(id: string, target: Target, side: Side, trapSym?: Sym) {
    const d = CARDS[id];
    let to = '';
    if (d.needsSym) to = side === this.me ? (trapSym ? t('g.on', { sym: symName(trapSym) }) : t('g.pickSym')) : '';
    else if (target.type === 'unit' && (d.kind === 'spell')) {
      const foe = this.g.players[side === this.me ? this.foe : this.me];
      const u = foe.units.find(x => x.uid === target.uid);
      to = `→ ${u ? cardName(u.defId) : t('g.hero')}`;
    }
    return `${cardHTML(id, 'mini', `data-card="${id}"`)}${to ? `<small>${esc(to)}</small>` : ''}`;
  }

  private setSlot(id: string, sym: Sym | null, flipped: boolean, state = '') {
    const slot = $(id, this.stage);
    slot.className = `slot ${state} ${sym ? 'sym-' + sym : ''}`;
    $('.front', slot).innerHTML = sym ? `${symArt(sym)}<b>${symName(sym)}</b>` : '';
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
    // Contre le bot, pas de rattrapage si l'onglet était en arrière-plan : on repart de maintenant.
    // En ligne, c'est l'horloge du serveur qui compte.
    this.roundStart = this.net ? at : Math.max(at, performance.now() - 200);
    this.lastTick = -1;
    const tr = this.tuto?.rounds[this.g.round - 1];
    tr?.setup?.(this.g);
    this.botChoice = this.net ? null : tr ? tr.bot(this.g) : aiChoose(this.g, this.foe, this.diff, this.rng);
    this.setSlot('#foeSlot', null, false, 'waiting');
    $('#foePlay', this.stage).innerHTML = '';
    this.stage.classList.add('deciding');
    if (this.g.round === TIMING.rounds - TIMING.suddenDeathRounds + 1) {
      this.banner(t('g.sudden'), 'info', 1400);
      this.onHeat(0.75);
    } else if (this.g.round === TIMING.rounds) this.banner(t('g.lastRound'), 'info', 1400);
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
    $('#roundNo', st).textContent = t('g.round', { r: Math.min(round, TIMING.rounds), n: TIMING.rounds });
    const sd = isSuddenDeath(round);
    $('#clock', st).classList.toggle('sudden', sd);
    $('#sd', st).textContent = sd ? t('g.suddenTag') : '';
    // Chrono de manche : 12 cases (9 de choix, 3 de révélation) qui s'éteignent une à une.
    const roundLen = TIMING.choose + TIMING.reveal;
    const elapsed = Math.max(0, Math.min(into, roundLen));
    const deciding = this.phase === 'decide';
    const pickLeft = TIMING.choose - into;
    const hurry = deciding && pickLeft < 3;
    const segs = $('#rtSeg', st).children;
    for (let i = 0; i < segs.length; i++) segs[i].classList.toggle('off', i < Math.floor(elapsed));
    const rt = $('#rt', st);
    rt.classList.toggle('hurry', hurry);
    rt.classList.toggle('reveal', !deciding);
    $('#rtLabel', st).textContent = deciding ? (hurry ? t('g.hurry') : t('g.choose')) : t('g.reveal');
    $('#rtNum', st).textContent = String(Math.max(0, Math.ceil(deciding ? pickLeft : roundLen - elapsed)));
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
    if (this.net) return this.resolveOnline();
    this.phase = 'resolve';
    this.stage.classList.remove('deciding');
    this.showPreview(null);
    if (!this.sel.sym) {
      this.sel.sym = SYMS[Math.floor(Math.random() * 3)];
      this.toast(t('g.randomSym'));
    }
    sfx.lock();
    const mine: Choice = { sym: this.sel.sym, target: this.sel.target, card: this.sel.card, unit: this.sel.unit, slot: this.sel.slot, trapSym: this.sel.trapSym, ult: this.sel.ult };
    const choices: [Choice, Choice] = this.me === 0 ? [mine, this.botChoice!] : [this.botChoice!, mine];
    this.stats.syms[mine.sym]++;
    this.foeChoice = this.botChoice;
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

  /** Fin du chrono en ligne : le serveur résout la manche, on anime ce qu'il renvoie. */
  private async resolveOnline(): Promise<void> {
    const net = this.net!;
    this.phase = 'resolve';
    this.stage.classList.remove('deciding');
    this.showPreview(null);
    sfx.lock();
    const round = this.g.round;
    let res;
    try { res = await net.resolveRound(round); } catch { res = null; }
    if (this.quit()) return;
    if (!res) { this.toast(t('net.lost')); await wait(1500); return this.resolveOnline(); }
    if (res.log) {
      const mine = res.log.choices[this.me];
      if (!this.sel.sym) this.toast(t('g.randomSym'));
      this.stats.syms[mine.sym]++;
      this.foeChoice = res.log.choices[this.foe];
      $('#hand', this.stage).querySelectorAll('.picked').forEach(c => c.classList.add('played'));
      const steps = res.log.steps;
      if (steps.length) this.g = { ...this.g, players: structuredClone(steps[steps.length - 1].snap) };
      const next = net.roundStartAt(round + 1);
      const budget = res.over || next === null ? ANIM_BUDGET : Math.max(600, Math.min(ANIM_BUDGET, next - performance.now() - 250));
      const total = steps.reduce((acc, s) => acc + baseDuration(s.ev), 0);
      this.speed = Math.min(1, budget / Math.max(1, total));
      await this.play(steps);
      if (this.quit()) return;
    }
    this.g = structuredClone(res.state);
    if (res.over || this.g.winner !== null) return this.finish();
    const at = net.roundStartAt(this.g.round) ?? performance.now();
    await wait(at - performance.now());
    if (this.quit()) return;
    this.beginDecision(at);
  }

  private pause(ms: number) { return wait(ms * this.speed); }

  /** Joue une action sur un personnage du terrain : attaque, sort, coup reçu, soin, apparition, mort. */
  private act(el: Element | null | undefined, cls: 'atk' | 'cast' | 'hurt' | 'heal' | 'summon' | 'dying' | 'ult', keep = false) {
    const a = el?.querySelector<HTMLElement>('.actor');
    if (!a) return;
    a.classList.remove(cls);
    void a.offsetWidth;
    a.classList.add(cls);
    if (!keep) setTimeout(() => a.classList.remove(cls), 700);
  }

  /** Qui frappe, pour un dégât donné : le héros (duel), une créature (Faucheur) ou un sort lancé par le héros. */
  private striker(ev: Extract<GameEvent, { t: 'damage' }>): { el: Element | null; how: 'atk' | 'cast' } {
    const from = ev.side === this.me ? this.foe : this.me;
    const hero = $(from === this.me ? '#myHero' : '#foeHero', this.stage);
    if (ev.source === 'Faucheur') return { el: this.stage.querySelector(`${from === this.me ? '#myUnits' : '#foeUnits'} [data-card="faucheur"]`) ?? hero, how: 'atk' };
    if (ev.source.startsWith('Duel') || ev.source === 'Écrasement' || ev.source === 'Lames jumelles') return { el: hero, how: 'atk' };
    return { el: hero, how: 'cast' };
  }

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
          if (side === 'foe') box.innerHTML = this.playHTML(ev.cardId, this.foeChoice?.target ?? { type: 'hero' }, this.foe);
          box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop');
          if (CARDS[ev.cardId].kind !== 'unit') this.act($(side === 'me' ? '#myHero' : '#foeHero', this.stage), 'cast');
          sfx.summon();
          this.renderBoard(snap);
          await this.pause(d);
          break;
        }
        case 'trap': {
          this.banner(t('g.ambush'), 'trap', 700);
          sfx.trap();
          await this.pause(d);
          break;
        }
        case 'ult': {
          const h = HEROES[ev.hero];
          this.banner(heroTxt(ev.hero).ultName, `ult ${ev.side === this.me ? 'me' : 'foe'}`, 900);
          sfx.ult();
          this.fx.shake(18);
          const caster = $(ev.side === this.me ? '#myHero' : '#foeHero', this.stage);
          this.act(caster, 'ult');
          this.stage.classList.remove('ultdim'); void this.stage.offsetWidth; this.stage.classList.add('ultdim');
          setTimeout(() => this.stage.classList.remove('ultdim'), 750);
          const c = this.fx.center(caster);
          this.fx.burst(c.x, c.y, SYM_COLOR[h.sym], 60, 10);
          await this.pause(d);
          break;
        }
        case 'duel': {
          const w = ev.winner;
          const ms = snap[this.me].history.at(-1)!;
          const fs = snap[this.foe].history.at(-1)!;
          if (w === null) {
            this.banner(t('g.tie'), 'tie', 700);
            sfx.tie();
            this.setSlot('#mySlot', ms, true, 'tie');
            this.setSlot('#foeSlot', fs, true, 'tie');
            this.stats.ties++;
          } else {
            const iWin = w === this.me;
            this.banner(ev.feint !== undefined ? (iWin ? t('g.feintWin') : t('g.feintFoe')) : iWin ? t('g.won') : t('g.lost'), iWin ? 'win' : 'lose', 700);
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
          const by = this.striker(ev);
          this.act(by.el, by.how);
          if (by.how === 'cast' && by.el && el) {
            // Sort : un projectile part du lanceur et file vers la cible.
            const a = this.fx.center(by.el), b = this.fx.center(el);
            this.fx.beam(a.x, a.y - 30, b.x, b.y, ev.side === this.me ? '#ff4fa3' : '#c86bff');
            await this.pause(d * 0.3);
          } else await this.pause(d * 0.15);
          if (el) {
            this.act(el, 'hurt');
            if (ev.target.type === 'hero' && snap[ev.side].hp <= 0) this.act(el, 'dying', true);
            const c = this.fx.center(el);
            this.fx.float(c.x, c.y - 20, `-${ev.amount}`, ev.amount >= 8 ? 'dmg big' : 'dmg');
            this.fx.burst(c.x, c.y, ev.side === this.me ? '#ff4d6d' : '#ffd166', 10 + ev.amount * 3, 4 + ev.amount * 0.6);
            this.fx.shake(Math.min(26, 4 + ev.amount * 2));
            el.classList.remove('hit'); void (el as HTMLElement).offsetWidth; el.classList.add('hit');
          }
          sfx.hit(ev.amount >= 7);
          if (ev.side === this.foe) this.stats.dealt += ev.amount;
          await this.pause(d * 0.25);
          this.renderBoard(snap);
          await this.pause(d * 0.5);
          break;
        }
        case 'heal': {
          const el = this.targetEl(ev.side, ev.target);
          if (el) { this.act(el, 'heal'); const c = this.fx.center(el); this.fx.float(c.x, c.y - 20, `+${ev.amount}`, 'heal'); this.fx.sparkle(c.x, c.y, '#41e08a'); }
          sfx.heal();
          this.renderBoard(snap);
          await this.pause(d);
          break;
        }
        case 'summon': {
          this.renderBoard(snap);
          const u = this.stage.querySelector(`[data-uid="${ev.uid}"]`);
          this.act(u, 'summon');
          if (u) { const c = this.fx.center(u); this.fx.dust(c.x, c.y + 60); }
          sfx.summon();
          await this.pause(d);
          break;
        }
        case 'death': {
          const el = this.stage.querySelector(`[data-uid="${ev.uid}"]`);
          if (el) {
            this.act(el, 'dying', true);
            const c = this.fx.center(el);
            const col = SYM_COLOR[CARDS[(el as HTMLElement).dataset.card ?? '']?.unit?.sym ?? 'R'] ?? '#ffffff';
            setTimeout(() => { this.fx.burst(c.x, c.y, '#ffffff', 30, 9); this.fx.burst(c.x, c.y, col, 40, 7); this.fx.shake(10); }, 220);
          }
          sfx.hit(true);
          await this.pause(d);
          this.renderBoard(snap);
          break;
        }
        case 'info':
          if (ev.text !== 'Fin de partie') { this.banner(fromEngine(ev.text), 'info', 700); await this.pause(d); }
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
    this.banner(t('g.timeUp'), 'info', 1200);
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
    if (loser === null) { this.banner(t('g.tie'), 'tie', 1200); sfx.tie(); }
    else {
      const el = $(loser === this.me ? '#myHero' : '#foeHero', this.stage);
      this.act(el, 'dying', true);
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
      online: !!this.net,
    });
  }
}
