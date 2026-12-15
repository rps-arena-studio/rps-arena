// Tutoriel : un combat entièrement scripté contre un bot.
// À chaque étape le temps est figé, l'écran est grisé sauf l'élément visé, et une bulle explique
// quoi faire. On passe à l'étape suivante seulement quand l'action demandée est faite.
import type { Choice, GameState, HeroId, Sym, Target } from '../engine/types';
import { t } from '../i18n';
import type { UiKey } from '../i18n/fr';

/** Ce que voit une étape pour savoir si l'action demandée est faite. */
export interface TutoCtx {
  sym?: Sym;
  target: Target;
  /** Carte posée dans la zone de carte (id), unité posée (id), symbole piégé, ultime armé. */
  card?: string;
  unit?: string;
  trapSym?: Sym;
  ult: boolean;
}

export interface TutoStep {
  /** Clé du texte de la bulle dans les langues (HTML simple : <b> autorisé). */
  text: UiKey;
  /** Éléments mis en lumière (sélecteurs dans la scène). */
  at?: string[];
  /** Action attendue : tant qu'elle n'est pas faite, pas de bouton « Suivant ». */
  done?: (c: TutoCtx) => boolean;
  /** Éléments cliquables / déplaçables pendant l'étape (par défaut : ceux mis en lumière). */
  allow?: string[];
  /** Clé du libellé du bouton (étapes sans action). */
  next?: UiKey;
}

export interface TutoRound {
  /** Réglages de l'état au début de la manche (énergie, jauge…), pour que le script tombe juste. */
  setup?: (g: GameState) => void;
  bot: (g: GameState) => Choice;
  steps: TutoStep[];
}

export interface TutoScript {
  hero: HeroId;
  foe: HeroId;
  /** Main et deck de départ, dans l'ordre de pioche. */
  hands: [string[], string[]];
  decks: [string[], string[]];
  rounds: TutoRound[];
  outro: TutoStep[];
}

const idx = (g: GameState, side: 0 | 1, id: string) => g.players[side].hand.indexOf(id);
const HAND = (id: string) => `#hand [data-card="${id}"]`;
const SLOTS = '#myUnits .unit.empty[data-slot]';

/** Colosse (Pierre) contre Assassin (Ciseaux), 4 manches, victoire par KO. */
export const TUTORIAL: TutoScript = {
  hero: 'colosse',
  foe: 'assassin',
  hands: [['sentinelle', 'eclair', 'golem'], ['dryade', 'bouclier', 'faucheur']],
  decks: [['embuscade', 'bouclier', 'charge', 'feinte', 'dryade'], ['eclair', 'feinte', 'dague', 'sentinelle', 'golem']],
  rounds: [
    {
      setup: g => { g.players[0].energy = 2; },
      bot: g => ({ sym: 'S', target: { type: 'hero' }, unit: idx(g, 1, 'dryade'), slot: 1 }),
      steps: [
        { text: 'tuto.1.1', next: 'tuto.go' },
        { text: 'tuto.1.2', at: ['#myHero'] },
        { text: 'tuto.1.3', at: ['#foeHero'] },
        { text: 'tuto.1.4', at: ['#syms'] },
        { text: 'tuto.1.5', at: ['#syms [data-sym="R"]'], done: c => c.sym === 'R' },
        { text: 'tuto.1.6', at: ['#mySlot'] },
        { text: 'tuto.1.7', at: ['#myHero .energy'] },
        { text: 'tuto.1.8', at: [HAND('sentinelle'), SLOTS], done: c => c.unit === 'sentinelle' },
        { text: 'tuto.1.9', at: ['#myUnits'] },
        { text: 'tuto.1.10', at: ['#rt'], next: 'tuto.launch' },
      ],
    },
    {
      setup: g => { g.players[0].energy = 4; },
      bot: () => ({ sym: 'P', target: { type: 'hero' } }),
      steps: [
        { text: 'tuto.2.1', at: ['#foeHero'] },
        { text: 'tuto.2.2', at: ['#foeUnits [data-uid]'], done: c => c.target.type === 'unit' },
        { text: 'tuto.2.3', at: [HAND('golem'), SLOTS], done: c => c.unit === 'golem' },
        { text: 'tuto.2.4', at: [HAND('eclair'), '#myPlay'], done: c => c.card === 'eclair' },
        { text: 'tuto.2.5', at: ['#syms [data-sym="R"]'], done: c => c.sym === 'R' },
        { text: 'tuto.2.6', next: 'tuto.launch' },
      ],
    },
    {
      setup: g => { g.players[0].energy = 2; },
      bot: () => ({ sym: 'S', target: { type: 'hero' } }),
      steps: [
        { text: 'tuto.3.1', at: ['#myUnits'] },
        { text: 'tuto.3.2', at: ['#foeUnits', '#myUnits'] },
        { text: 'tuto.3.3', at: ['#foeHero .hist', '#myHero .hist'] },
        { text: 'tuto.3.4', at: [HAND('embuscade'), '#myPlay'], done: c => c.card === 'embuscade' },
        { text: 'tuto.3.5', at: ['#trapPick [data-trap="S"]'], done: c => c.trapSym === 'S' },
        { text: 'tuto.3.6', at: ['#syms [data-sym="R"]'], done: c => c.sym === 'R' },
        { text: 'tuto.3.7', at: ['#foeHero'], next: 'tuto.launch' },
      ],
    },
    {
      setup: g => { g.players[0].energy = 3; g.players[0].ult = 100; },
      bot: () => ({ sym: 'S', target: { type: 'hero' } }),
      steps: [
        { text: 'tuto.4.1', at: ['#foeHero'] },
        { text: 'tuto.4.2', at: ['#ultBtn'], done: c => c.ult },
        { text: 'tuto.4.3', at: ['#time'] },
        { text: 'tuto.4.4', at: ['#syms [data-sym="R"]'], done: c => c.sym === 'R' },
        { text: 'tuto.4.5', next: 'tuto.launch' },
      ],
    },
  ],
  outro: [
    { text: 'tuto.end.1', next: 'tuto.next' },
    { text: 'tuto.end.2', next: 'tuto.finish' },
  ],
};

/** La bulle, le voile grisé et le filtre des clics. */
export class Coach {
  private dim: SVGSVGElement;
  private bubble: HTMLDivElement;
  private step: TutoStep | null = null;
  private resolveStep: (() => void) | null = null;
  private raf = 0;
  private n = 0;
  private total = 0;

  constructor(private stage: HTMLElement, private ctx: () => TutoCtx) {
    this.dim = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.dim.setAttribute('class', 'tuto-dim');
    this.dim.setAttribute('viewBox', '0 0 1280 720');
    this.bubble = document.createElement('div');
    this.bubble.className = 'tuto-bubble';
    this.hide();
    stage.append(this.dim, this.bubble);
    // Filtre : pendant une étape, seuls les éléments autorisés réagissent (et la bulle, et « Quitter »).
    for (const type of ['click', 'dragstart', 'drop', 'pointerdown'] as const) {
      stage.addEventListener(type, e => {
        if (!this.step) return;
        const t = e.target as HTMLElement;
        if (t.closest('.tuto-bubble, #forfeitBtn, #gameSetBtn, #gearBtn') || this.allowed().some(s => t.closest(s))) return;
        e.stopPropagation();
        e.preventDefault();
      }, true);
    }
    this.bubble.addEventListener('click', e => {
      if ((e.target as HTMLElement).closest('[data-tnext]')) this.finishStep();
    });
  }

  /** L'élément peut-il réagir pendant l'étape en cours ? (sert au glisser-déposer, qui ne passe pas par les clics) */
  allows(el: Element) {
    return !this.step || !!el.closest('.tuto-bubble, #forfeitBtn, #gameSetBtn, #gearBtn') || this.allowed().some(s => el.closest(s));
  }

  private allowed() { return this.step?.allow ?? (this.step?.done ? this.step.at ?? [] : []); }

  /** Joue une suite d'étapes ; la promesse se résout quand la dernière est faite. */
  async run(steps: TutoStep[]) {
    this.total = steps.length;
    for (this.n = 0; this.n < steps.length; this.n++) {
      if (!this.stage.isConnected) return;
      await new Promise<void>(res => { this.resolveStep = res; this.show(steps[this.n]); });
    }
    this.hide();
  }

  /** À appeler après chaque changement du choix du joueur. */
  check() {
    if (this.step?.done?.(this.ctx())) this.finishStep();
  }

  private finishStep() {
    const r = this.resolveStep;
    this.step = null;
    this.resolveStep = null;
    r?.();
  }

  private show(step: TutoStep) {
    this.step = step;
    const action = !!step.done;
    this.bubble.innerHTML = `<div class="tuto-n">${t('tuto.header', { n: this.n + 1, total: this.total })}</div>
      <p>${t(step.text)}</p>
      ${action ? `<div class="tuto-do">${t('tuto.yourTurn')}</div>` : `<button class="btn play" data-tnext>${t(step.next ?? 'tuto.next')}</button>`}`;
    this.bubble.hidden = false;
    this.dim.style.display = '';
    cancelAnimationFrame(this.raf);
    this.place();
    // Une action déjà faite (le joueur avait anticipé) valide l'étape tout de suite.
    queueMicrotask(() => this.check());
  }

  hide() {
    this.step = null;
    cancelAnimationFrame(this.raf);
    this.bubble.hidden = true;
    this.dim.style.display = 'none';
  }

  destroy() {
    this.hide();
    this.resolveStep = null;
    this.dim.remove();
    this.bubble.remove();
  }

  /** Recalcule les trous du voile et la place de la bulle à chaque image (le plateau se redessine). */
  private place = () => {
    const step = this.step;
    if (!step) return;
    this.raf = requestAnimationFrame(this.place);
    const sr = this.stage.getBoundingClientRect();
    const k = sr.width / 1280 || 1;
    const rects: { x: number; y: number; w: number; h: number }[] = [];
    for (const sel of step.at ?? []) {
      this.stage.querySelectorAll<HTMLElement>(sel).forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        const pad = 6;
        rects.push({ x: (r.left - sr.left) / k - pad, y: (r.top - sr.top) / k - pad, w: r.width / k + pad * 2, h: r.height / k + pad * 2 });
      });
    }
    const holes = rects.map(r => `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z`).join('');
    this.dim.innerHTML = `<path fill-rule="evenodd" d="M0 0H1280V720H0Z${holes}"/>${rects.map(r => `<rect class="tuto-ring" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`).join('')}`;

    const bw = 360, bh = this.bubble.offsetHeight || 140;
    let x = 640 - bw / 2, y = 360 - bh / 2;
    if (rects.length) {
      const x0 = Math.min(...rects.map(r => r.x)), y0 = Math.min(...rects.map(r => r.y));
      const x1 = Math.max(...rects.map(r => r.x + r.w)), y1 = Math.max(...rects.map(r => r.y + r.h));
      const cx = (x0 + x1) / 2;
      if (y1 - y0 > 420) { // zone très haute : bulle à côté
        x = x1 + 16 + bw < 1270 ? x1 + 16 : x0 - 16 - bw;
        y = (y0 + y1) / 2 - bh / 2;
      } else {
        x = cx - bw / 2;
        y = (y0 + y1) / 2 > 360 ? y0 - bh - 16 : y1 + 16;
        if (y < 10 || y + bh > 710) { // pas la place en hauteur : à côté
          x = x1 + 16 + bw < 1270 ? x1 + 16 : x0 - 16 - bw;
          y = (y0 + y1) / 2 - bh / 2;
        }
      }
    }
    x = Math.max(10, Math.min(1270 - bw, x));
    y = Math.max(10, Math.min(710 - bh, y));
    this.bubble.style.left = `${x}px`;
    this.bubble.style.top = `${y}px`;
  };
}
