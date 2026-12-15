// Musiques du jeu (fichiers MP3 fournis par l'équipe, compressés et normalisés en volume).
// Menu : les 4 morceaux s'enchaînent dans un ordre aléatoire. Combat : Pixel Boss Rush en boucle.
// Les navigateurs bloquent le son avant la première interaction : on tente de jouer tout de suite,
// puis on réessaie au premier clic ou à la première touche.
import combat from '../assets/music/combat.mp3';
import m1 from '../assets/music/menu-1.mp3';
import m2 from '../assets/music/menu-2.mp3';
import m3 from '../assets/music/menu-3.mp3';
import m4 from '../assets/music/menu-4.mp3';

export type Track = 'menu' | 'combat';
const MENU = [m1, m2, m3, m4];
/** Niveau maximal de la musique (curseur à 100 %) : reste sous les effets sonores. */
const MUSIC_MAX = 0.32;

const el = new Audio();
el.preload = 'auto';
let want: Track | null = null;
let playing: Track | null = null;
let volume = 0.7;
let muted = false;
let queue: string[] = [];
let fade = 0;

function nextMenuSrc() {
  if (!queue.length) {
    queue = [...MENU].sort(() => Math.random() - 0.5);
    if (queue[0] === el.src && queue.length > 1) queue.push(queue.shift()!);
  }
  return queue.shift()!;
}

const level = () => (muted ? 0 : volume * MUSIC_MAX);

function tryPlay() {
  if (!want || level() === 0) { el.pause(); return; }
  el.play().catch(() => { /* bloqué tant qu'il n'y a pas eu d'interaction */ });
}

/** Change de morceau avec un court fondu. */
export function setTrack(t: Track) {
  if (want === t) return;
  want = t;
  clearInterval(fade);
  const start = () => {
    playing = t;
    el.loop = t === 'combat';
    el.src = t === 'combat' ? combat : nextMenuSrc();
    el.volume = level();
    tryPlay();
  };
  if (!playing || el.paused) { start(); return; }
  fade = window.setInterval(() => {
    el.volume = Math.max(0, el.volume - 0.03);
    if (el.volume <= 0.001) { clearInterval(fade); start(); }
  }, 30);
}

el.addEventListener('ended', () => {
  if (want !== 'menu') return;
  el.src = nextMenuSrc();
  tryPlay();
});

export function setMusicVolume(v: number) {
  volume = Math.max(0, Math.min(1, v));
  clearInterval(fade);
  el.volume = level();
  if (el.paused) tryPlay();
}
export function setMusicMuted(m: boolean) {
  muted = m;
  clearInterval(fade);
  el.volume = level();
  if (m) el.pause(); else tryPlay();
}

// Premier geste de l'utilisateur : le navigateur autorise enfin le son.
for (const ev of ['pointerdown', 'keydown', 'touchstart'] as const) {
  addEventListener(ev, () => { if (want && el.paused) tryPlay(); }, { capture: true });
}
