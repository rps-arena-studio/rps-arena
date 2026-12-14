// Petits sons synthétisés en WebAudio : pas de fichiers, juste du feedback arcade.
let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean) { muted = m; }
export function isMuted() { return muted; }

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.08, slide = 0, delay = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, vol = 0.1) {
  const a = ac();
  if (!a) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const s = a.createBufferSource();
  const g = a.createGain();
  g.gain.value = vol;
  s.buffer = buf;
  s.connect(g).connect(a.destination);
  s.start();
}

export const sfx = {
  click: () => tone(660, 0.05, 'square', 0.04),
  select: () => tone(880, 0.07, 'triangle', 0.06, 220),
  lock: () => { tone(330, 0.08, 'square', 0.06); tone(495, 0.1, 'square', 0.05, 0, 0.06); },
  tick: () => tone(1200, 0.03, 'square', 0.03),
  reveal: () => { noise(0.18, 0.12); tone(220, 0.25, 'sawtooth', 0.05, 440); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, 'square', 0.05, 0, i * 0.06)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.16, 'sawtooth', 0.05, 0, i * 0.08)),
  tie: () => { tone(440, 0.12, 'triangle', 0.06); tone(440, 0.12, 'triangle', 0.06, 0, 0.12); },
  hit: (big: boolean) => { noise(big ? 0.25 : 0.12, big ? 0.22 : 0.12); tone(big ? 110 : 180, 0.15, 'square', 0.07, -80); },
  heal: () => tone(660, 0.2, 'sine', 0.07, 440),
  summon: () => tone(200, 0.2, 'triangle', 0.08, 400),
  ult: () => { noise(0.5, 0.2); [262, 392, 523, 784].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.05, 0, i * 0.05)); },
  trap: () => { tone(900, 0.06, 'square', 0.06); noise(0.2, 0.15); },
};
