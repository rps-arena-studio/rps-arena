// Particules, nombres flottants et secousses d'écran.
interface P { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }

export class Fx {
  private ctx: CanvasRenderingContext2D;
  private parts: P[] = [];
  private shakeAmt = 0;
  private alive = true;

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
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: max, max, size: 4 + Math.random() * 6, color });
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
    c.clearRect(0, 0, 1280, 720);
    for (const p of this.parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.vx *= 0.97; p.life--;
      const s = p.size * (p.life / p.max);
      c.fillStyle = p.color;
      c.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.ceil(s), Math.ceil(s));
    }
    this.parts = this.parts.filter(p => p.life > 0);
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
