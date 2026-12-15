// Sons synthétisés en WebAudio, sans fichiers. Choix : des notes rondes (sinus, triangle),
// une attaque douce, un filtre passe-bas et un léger écho, pour un retour agréable et pas agressif.
let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let muted = false;
/** Volume des effets (0 à 1), réglé dans Paramètres. */
let sfxVolume = 1;

export function setMuted(m: boolean) { muted = m; }
export function isMuted() { return muted; }
export function setSfxVolume(v: number) {
  sfxVolume = Math.max(0, Math.min(1, v));
  if (bus) bus.gain.value = 0.9 * sfxVolume;
}

function ac(): AudioContext | null {
  if (muted || sfxVolume === 0) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      // Chaîne commune : filtre doux + petit écho, puis un compresseur pour éviter les pics.
      bus = ctx.createGain();
      bus.gain.value = 0.9 * sfxVolume;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      const comp = ctx.createDynamicsCompressor();
      const delay = ctx.createDelay();
      delay.delayTime.value = 0.11;
      const fb = ctx.createGain();
      fb.gain.value = 0.18;
      bus.connect(lp).connect(comp).connect(ctx.destination);
      lp.connect(delay).connect(fb).connect(delay);
      fb.connect(comp);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

/** Une note avec attaque douce et extinction naturelle. */
function note(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; delay?: number; slide?: number; attack?: number } = {}) {
  const a = ac();
  if (!a || !bus) return;
  const { type = 'sine', vol = 0.12, delay = 0, slide = 0, attack = 0.012 } = opts;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Souffle filtré (pour les impacts) : bien plus doux qu'un bruit blanc brut. */
function thump(dur: number, vol = 0.12, freq = 500) {
  const a = ac();
  if (!a || !bus) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = a.createBufferSource();
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = a.createGain();
  g.gain.value = vol;
  s.buffer = buf;
  s.connect(f).connect(g).connect(bus);
  s.start();
}

/** Souffle dont la couleur glisse d'une fréquence à l'autre (déchirure, envol). */
function sweep(dur: number, f0: number, f1: number, vol = 0.1, q = 1.2) {
  const a = ac();
  if (!a || !bus) return;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
  const s = a.createBufferSource();
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, a.currentTime);
  f.frequency.exponentialRampToValueAtTime(f1, a.currentTime + dur);
  const g = a.createGain();
  g.gain.value = vol;
  s.buffer = buf;
  s.connect(f).connect(g).connect(bus);
  s.start();
}

/** Gamme pentatonique : chaque carte retournée monte d'un cran (effet « combo »). */
const PENTA = [0, 2, 4, 7, 9];
const pentaHz = (k: number, base = 392) => base * 2 ** ((PENTA[k % 5] + 12 * Math.floor(k / 5)) / 12);

/** Sons de l'ouverture des paquets. */
export const pk = {
  /** Le paquet tombe sur la table. */
  land: () => { thump(0.22, 0.22, 260); note(82, 0.25, { vol: 0.12, slide: -20 }); },
  /** Un cran de déchirure (p de 0 à 1 : plus on avance, plus c'est aigu). */
  tear: (p: number) => { sweep(0.05, 1400 + p * 2600, 2200 + p * 3200, 0.16, 2); },
  /** Le haut du paquet arraché. */
  rip: () => { sweep(0.32, 900, 5200, 0.3, 0.8); thump(0.3, 0.2, 900); },
  /** La lumière sort du paquet. */
  burst: (tier: number) => {
    thump(0.45, 0.26, 240); note(65, 0.6, { vol: 0.14, slide: -15 });
    const ch = tier >= 3 ? [523, 659, 784, 1046, 1318] : tier >= 2 ? [523, 659, 784, 1046] : [523, 659, 784];
    ch.forEach((f, i) => note(f, 0.5, { type: 'triangle', vol: 0.05, delay: 0.05 + i * 0.04 }));
  },
  /** Une carte se pose (i : rang dans la donne). */
  deal: (i: number) => { sweep(0.09, 600, 2400, 0.06, 1); note(pentaHz(i, 784), 0.05, { type: 'square', vol: 0.018, delay: 0.05 }); },
  /** Survol d'une carte face cachée. */
  hover: () => note(1568, 0.03, { type: 'square', vol: 0.012 }),
  /** Retournement : note qui monte à chaque carte. */
  flip: (k: number, rank: number) => {
    sweep(0.12, 2600, 700, 0.07, 1);
    const f = pentaHz(k + rank * 2);
    note(f, 0.22, { type: 'square', vol: 0.03, delay: 0.04 });
    note(f * 2, 0.3, { type: 'triangle', vol: 0.04, delay: 0.04 });
  },
  /** Montée de suspense avant une carte rare (dur en secondes). */
  riser: (dur: number, rank: number) => {
    note(180, dur, { type: 'sawtooth', vol: 0.025, slide: rank >= 3 ? 1400 : 700, attack: dur * 0.8 });
    note(270, dur, { type: 'square', vol: 0.015, slide: rank >= 3 ? 2000 : 900, attack: dur * 0.8 });
    sweep(dur, 300, rank >= 3 ? 6000 : 3500, 0.07, 3);
  },
  /** Battement de cœur (pendant le suspense Full art). */
  beat: () => { thump(0.12, 0.2, 160); thump(0.1, 0.14, 160); },
  /** Éclat d'une finition rare. */
  sparkle: (rank: number) => {
    const n = rank >= 3 ? 8 : rank >= 2 ? 6 : 4;
    for (let i = 0; i < n; i++) note(pentaHz(i + 5, 784), 0.18, { type: 'triangle', vol: 0.035, delay: i * 0.045 });
    if (rank >= 2) chord(rank >= 3 ? [262, 392, 523, 659, 784] : [392, 523, 659], 0.8, 0.045, 0.02);
    if (rank >= 3) { thump(0.7, 0.3, 300); note(55, 1, { vol: 0.16, slide: -10 }); }
  },
  /** Tampon « Nouveau ». */
  stamp: () => { thump(0.08, 0.16, 700); note(988, 0.12, { type: 'square', vol: 0.025 }); },
  /** Une pièce rendue (doublon). */
  coin: (i = 0) => { note(1976 + i * 40, 0.05, { type: 'square', vol: 0.02 }); note(2637 + i * 40, 0.14, { type: 'square', vol: 0.02, delay: 0.05 }); },
  /** Bilan qui s'affiche. */
  done: () => chord([523, 659, 784, 1046], 0.5, 0.05, 0.06),
};

// Voix d'annonceur (CC0, Kenney « Voiceover Pack: Fighter », voir src/assets/announcer/SOURCE.md).
import v1 from '../assets/announcer/1.mp3?inline';
import v2 from '../assets/announcer/2.mp3?inline';
import v3 from '../assets/announcer/3.mp3?inline';
import vFight from '../assets/announcer/fight.mp3?inline';

export type VoiceLine = '3' | '2' | '1' | 'fight';
const VOICE_SRC: Record<VoiceLine, string> = { '3': v3, '2': v2, '1': v1, fight: vFight };
/** Volume de la voix, réglé pour être au niveau des autres effets sonores. */
const VOICE_GAIN = 0.3;
const voiceBuf: Partial<Record<VoiceLine, AudioBuffer>> = {};

/** Décode les voix à l'avance (pendant l'intro) pour qu'elles partent sans délai. */
export async function loadVoices(): Promise<void> {
  const a = ac();
  if (!a) return;
  await Promise.all((Object.keys(VOICE_SRC) as VoiceLine[]).map(async k => {
    if (voiceBuf[k]) return;
    try {
      // Décodage local du base64 : pas de fetch(), que certaines pages intégrées (aperçus) bloquent.
      const b64 = VOICE_SRC[k].slice(VOICE_SRC[k].indexOf(',') + 1);
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      voiceBuf[k] = await a.decodeAudioData(bytes.buffer);
    } catch { /* format non lu : on retombera sur la synthèse vocale */ }
  }));
}

/** Joue une réplique de l'annonceur ; renvoie false si elle n'est pas disponible. */
export function playVoice(k: VoiceLine): boolean {
  const a = ac();
  const buf = voiceBuf[k];
  if (!a || !buf) return false;
  const s = a.createBufferSource();
  const g = a.createGain();
  // Même chaîne et même niveau que les autres sons du jeu (filtre doux + compresseur).
  g.gain.value = VOICE_GAIN;
  s.buffer = buf;
  s.connect(g).connect(bus!);
  s.start();
  return true;
}

/**
 * Secours : annonce vocale, avec la synthèse vocale du navigateur (aucun échantillon
 * enregistré) : voix anglaise, grave et lente. Silencieux si le navigateur n'en a pas.
 */
export function announce(text: string) {
  if (muted || sfxVolume === 0) return;
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices().filter(v => v.lang.startsWith('en'));
    u.voice = voices.find(v => /male|daniel|fred|alex|george|guy|david|mark/i.test(v.name)) ?? voices[0] ?? null;
    u.lang = 'en-US';
    u.rate = 0.85;
    u.pitch = 0.4;
    u.volume = sfxVolume;
    synth.speak(u);
  } catch { /* synthèse vocale indisponible */ }
}

/** Les voix se chargent parfois en retard : on les demande tôt. */
export function warmVoices() {
  try { window.speechSynthesis?.getVoices(); } catch { /* rien */ }
}

const chord = (fs: number[], dur: number, vol: number, step = 0) =>
  fs.forEach((f, i) => note(f, dur, { type: 'triangle', vol, delay: i * step }));

export const sfx = {
  click: () => note(880, 0.08, { vol: 0.05 }),
  select: () => { note(660, 0.12, { vol: 0.07 }); note(990, 0.14, { vol: 0.04, delay: 0.03 }); },
  lock: () => { note(523, 0.16, { vol: 0.07 }); note(784, 0.2, { vol: 0.05, delay: 0.05 }); },
  tick: () => note(1320, 0.06, { vol: 0.025 }),
  reveal: () => { thump(0.25, 0.14, 380); note(330, 0.35, { type: 'triangle', vol: 0.06, slide: 110 }); },
  win: () => chord([523, 659, 784, 1046], 0.45, 0.06, 0.07),
  lose: () => chord([392, 330, 262], 0.5, 0.05, 0.09),
  tie: () => { note(587, 0.25, { vol: 0.06 }); note(587, 0.25, { vol: 0.05, delay: 0.14 }); },
  hit: (big: boolean) => { thump(big ? 0.3 : 0.16, big ? 0.22 : 0.13, big ? 300 : 450); note(big ? 110 : 160, 0.2, { vol: 0.08, slide: -40 }); },
  heal: () => { note(784, 0.3, { vol: 0.05 }); note(1046, 0.35, { vol: 0.04, delay: 0.08 }); },
  summon: () => note(294, 0.3, { type: 'triangle', vol: 0.08, slide: 294 }),
  ult: () => { thump(0.5, 0.18, 260); chord([262, 392, 523, 784], 0.7, 0.05, 0.05); },
  /** Impact grave du décompte (3, 2, 1). */
  count: () => { thump(0.35, 0.22, 220); note(98, 0.45, { vol: 0.14, slide: -30 }); note(196, 0.3, { type: 'triangle', vol: 0.05 }); },
  /** Le gros coup du « Fight! ». */
  fight: () => { thump(0.7, 0.3, 320); note(73, 0.8, { vol: 0.16, slide: -20 }); chord([392, 523, 659, 784, 1046], 0.9, 0.05, 0.03); },
  /** Petit jingle provisoire de l'écran titre, en attendant le vrai. */
  jingle: () => { thump(0.3, 0.2, 260); chord([392, 523, 659, 784], 0.5, 0.06, 0.09); note(1046, 0.6, { vol: 0.05, delay: 0.42 }); },
  /** Survol d'un achat trop cher : petit « hum-hum » grave et discret. */
  nope: () => { note(233, 0.07, { type: 'square', vol: 0.03 }); note(185, 0.1, { type: 'square', vol: 0.03, delay: 0.08 }); },
  /** Clic sur un achat trop cher : buzzer d'arcade. */
  deny: () => { thump(0.14, 0.12, 320); note(147, 0.26, { type: 'sawtooth', vol: 0.05, slide: -45 }); note(139, 0.26, { type: 'square', vol: 0.035 }); },
  /** Billets qui tombent dans la caisse. */
  cash: () => { note(1568, 0.07, { type: 'square', vol: 0.025 }); note(2093, 0.28, { type: 'square', vol: 0.025, delay: 0.07 }); note(2637, 0.3, { vol: 0.03, delay: 0.11 }); },
  trap: () => { note(740, 0.12, { vol: 0.06 }); note(554, 0.2, { vol: 0.06, delay: 0.08 }); },
};
