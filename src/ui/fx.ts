// Particules, nombres flottants et secousses d'écran.
interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string; g: number; drag: number; spin?: number }

export class Fx {
  private ctx: CanvasRenderingContext2D;
  private parts: P[] = [];
  private shakeAmt = 0;
  private alive = true;
  private dirty = false;

  constructor(canvas: HTMLCanvasElement, private stage: HTMLElement) {
    this.ctx = canvas.getContext('2d')!;
    canvas.width = 1280;
    canvas.height = 720;
    const loop = () => { if (!this.alive) return; this.tick(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  /** Centre d'un élément en coordonnées de la scène (1280x720). */
  center(el: Element): { x: number; y: number } {
    const s = this.stage.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const k = 1280 / s.width;
    return { x: (r.left + r.width / 2 - s.left) * k, y: (r.top + r.height / 2 - s.top) * k };
  }

  burst(x: number, y: number, color: string, n = 24, speed = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random());
      const max = 30 + Math.random() * 30;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: max, max, size: 4 + Math.random() * 6, color, g: 0.25, drag: 0.97 });
    }
  }

  /** Projectile de sort : une traînée de pixels qui file du lanceur vers la cible. */
  beam(x1: number, y1: number, x2: number, y2: number, color: string) {
    const frames = 16;
    const vx = (x2 - x1) / frames, vy = (y2 - y1) / frames;
    for (let i = 0; i < 26; i++) {
      // Chaque grain part un peu plus tard (dans le passé) : ensemble ils forment une comète.
      const lag = i * 0.45;
      const max = frames + lag;
      this.parts.push({ x: x1 - vx * lag + (Math.random() - 0.5) * 6, y: y1 - vy * lag + (Math.random() - 0.5) * 6, vx, vy, life: max, max,
        size: 10 - i * 0.3, color: i % 4 === 0 ? '#ffffff' : color, g: 0, drag: 1 });
    }
  }

  /** Étincelles qui montent doucement (soin, bonus). */
  sparkle(x: number, y: number, color: string, n = 18) {
    for (let i = 0; i < n; i++) {
      const max = 40 + Math.random() * 30;
      this.parts.push({ x: x + (Math.random() - 0.5) * 90, y: y + Math.random() * 60, vx: 0, vy: -1.2 - Math.random() * 1.5, life: max, max,
        size: 4 + Math.random() * 4, color: i % 3 ? color : '#ffffff', g: 0, drag: 0.99 });
    }
  }

  /** Nuage de poussière au sol (une créature qui atterrit). */
  dust(x: number, y: number) {
    for (let i = 0; i < 22; i++) {
      const dir = i % 2 ? 1 : -1;
      const max = 22 + Math.random() * 18;
      this.parts.push({ x: x + dir * Math.random() * 20, y: y - Math.random() * 6, vx: dir * (1.5 + Math.random() * 3), vy: -0.6 - Math.random(), life: max, max,
        size: 6 + Math.random() * 6, color: i % 3 ? '#c9b48f' : '#8d7a5c', g: 0.03, drag: 0.93 });
    }
  }

  /** Confettis : tombent lentement en voletant (couleurs tirées au hasard). */
  confetti(x: number, y: number, colors: string[], n = 40, spread = 9) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = spread * (0.5 + Math.random());
      const max = 90 + Math.random() * 60;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: max, max, size: 5 + Math.random() * 5,
        color: colors[Math.floor(Math.random() * colors.length)], g: 0.12, drag: 0.95, spin: Math.random() * 6 });
    }
  }

  /** Pluie de confettis depuis le haut de l'écran. */
  rain(colors: string[], n = 80) {
    for (let i = 0; i < n; i++) {
      const max = 140 + Math.random() * 80;
      this.parts.push({ x: Math.random() * 1280, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, life: max, max,
        size: 5 + Math.random() * 5, color: colors[Math.floor(Math.random() * colors.length)], g: 0.03, drag: 0.995, spin: Math.random() * 6 });
    }
  }

  float(x: number, y: number, text: string, cls: string) {
    const el = document.createElement('div');
    el.className = `float ${cls}`;
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.stage.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  /** Arrête la boucle d'animation (calque retiré de la page). */
  destroy() { this.alive = false; }

  shake(amount: number) { this.shakeAmt = Math.max(this.shakeAmt, amount); }

  private tick() {
    const c = this.ctx;
    // Rien à dessiner : on ne retouche pas le canevas (économise le GPU quand tout est calme).
    if (this.parts.length || this.dirty) {
      c.clearRect(0, 0, 1280, 720);
      this.dirty = this.parts.length > 0;
    }
    for (const p of this.parts) {
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= p.drag; p.life--;
      const k = p.life / p.max;
      // Confettis : ils rétrécissent d'un côté puis de l'autre, comme un papier qui tourne.
      const w = p.spin ? p.size * Math.abs(Math.cos(p.life * 0.15 + p.spin)) + 1 : p.size * k;
      const h = p.spin ? p.size * (k < 0.2 ? k * 5 : 1) : p.size * k;
      c.fillStyle = p.color;
      c.fillRect(Math.round(p.x - w / 2), Math.round(p.y - h / 2), Math.ceil(w), Math.ceil(h));
    }
    this.parts = this.parts.filter(p => p.life > 0 && p.y < 760);
    if (this.shakeAmt > 0.3) {
      const a = this.shakeAmt;
      this.stage.style.setProperty('--sx', `${(Math.random() - 0.5) * a}px`);
      this.stage.style.setProperty('--sy', `${(Math.random() - 0.5) * a}px`);
      this.stage.style.setProperty('--sr', `${(Math.random() - 0.5) * a * 0.08}deg`);
      this.shakeAmt *= 0.86;
    } else if (this.shakeAmt) {
      this.shakeAmt = 0;
      this.stage.style.setProperty('--sx', '0px');
      this.stage.style.setProperty('--sy', '0px');
      this.stage.style.setProperty('--sr', '0deg');
    }
  }
}
