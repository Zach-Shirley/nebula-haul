// All music and sound is synthesised here with Web Audio. No audio files.
let ctx: AudioContext | null = null;
let master: GainNode, musicBus: GainNode, sfxBus: GainNode, delay: DelayNode, delayFb: GainNode;
let musicOn = true, sfxOn = true, timer = 0, nextTime = 0, step = 0;

function init() {
  if (ctx) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.32 : 0; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 0.55 : 0; sfxBus.connect(master);
  delay = ctx.createDelay(1); delay.delayTime.value = 0.375;
  delayFb = ctx.createGain(); delayFb.gain.value = 0.38;
  const dLp = ctx.createBiquadFilter(); dLp.type = 'lowpass'; dLp.frequency.value = 2200;
  delay.connect(dLp); dLp.connect(delayFb); delayFb.connect(delay); dLp.connect(musicBus);
}

export function unlock() {
  init();
  if (ctx!.state === 'suspended') ctx!.resume();
  if (musicOn && !timer) startMusic();
}
export function setMusic(on: boolean) {
  musicOn = on;
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(on ? 0.32 : 0, ctx.currentTime, 0.2);
  if (on && !timer) startMusic();
}
export function setSfx(on: boolean) {
  sfxOn = on;
  if (ctx) sfxBus.gain.setTargetAtTime(on ? 0.55 : 0, ctx.currentTime, 0.05);
}

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- Music: a slow original synthwave loop in A minor ----------
// Chords (MIDI roots and voicings): Am, F, C, G, Am, F, Dm, E
const CHORDS: number[][] = [
  [57, 60, 64], [53, 57, 60], [48, 55, 60, 64], [55, 59, 62],
  [57, 60, 64], [53, 57, 60, 64], [50, 57, 62, 65], [52, 56, 59, 64],
];
const BEAT = 60 / 92 / 2; // eighth notes at 92 bpm

function startMusic() {
  if (!ctx) return;
  nextTime = ctx.currentTime + 0.1;
  timer = window.setInterval(schedule, 50);
}
function schedule() {
  if (!ctx) return;
  while (nextTime < ctx.currentTime + 0.25) {
    playStep(step, nextTime);
    nextTime += BEAT;
    step = (step + 1) % (CHORDS.length * 8);
  }
}
function playStep(i: number, t: number) {
  const bar = Math.floor(i / 8), pos = i % 8, chord = CHORDS[bar];
  if (pos === 0) {
    for (const n of chord) pad(mtof(n), t, BEAT * 8.2);
    bass(mtof(chord[0] - 12), t, BEAT * 3);
  }
  if (pos === 4) bass(mtof(chord[0] - 12), t, BEAT * 2.5);
  if (pos === 6) bass(mtof(chord[0] - 5), t, BEAT * 1.5);
  // Arpeggio: up through the chord an octave higher, skipping a note now and then.
  const pattern = [0, 1, 2, 1, 3, 2, 1, 2];
  if (!(bar % 4 === 3 && pos === 7)) {
    const n = chord[pattern[pos] % chord.length] + 12 + (pos === 4 ? 12 : 0);
    pluck(mtof(n), t, pos % 2 ? 0.05 : 0.08);
  }
  if (pos === 0 || pos === 4) kick(t);
  if (pos % 2 === 1) hat(t, pos === 3 || pos === 7 ? 0.05 : 0.03);
}
function pad(f: number, t: number, d: number) {
  const c = ctx!;
  const g = c.createGain(), lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1100, t + d * 0.5); lp.frequency.linearRampToValueAtTime(600, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.8); g.gain.setValueAtTime(0.05, t + d - 0.6); g.gain.linearRampToValueAtTime(0, t + d);
  for (const det of [-7, 7]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
    o.connect(lp); o.start(t); o.stop(t + d + 0.05);
  }
  lp.connect(g); g.connect(musicBus);
}
function bass(f: number, t: number, d: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = f;
  lp.type = 'lowpass'; lp.frequency.value = 400;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(lp); lp.connect(g); g.connect(musicBus); o.start(t); o.stop(t + d + 0.05);
}
function pluck(f: number, t: number, v: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle'; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
  o.connect(g); g.connect(musicBus); g.connect(delay); o.start(t); o.stop(t + 0.4);
}
function kick(t: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
  g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.3);
}
let noiseBuf: AudioBuffer | null = null;
function noise() {
  if (!noiseBuf) {
    noiseBuf = ctx!.createBuffer(1, ctx!.sampleRate, ctx!.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const n = ctx!.createBufferSource(); n.buffer = noiseBuf; return n;
}
function hat(t: number, v: number) {
  const c = ctx!, n = noise(), hp = c.createBiquadFilter(), g = c.createGain();
  hp.type = 'highpass'; hp.frequency.value = 7000;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  n.connect(hp); hp.connect(g); g.connect(musicBus); n.start(t); n.stop(t + 0.06);
}

// ---------- Sound effects ----------
function blip(f: number, t: number, d: number, type: OscillatorType = 'sine', v = 0.3, slideTo?: number) {
  const c = ctx!, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + d + 0.02);
}

export type Sfx = 'click' | 'buy' | 'sell' | 'cash' | 'whoosh' | 'alarm' | 'good' | 'bad' | 'upgrade' | 'error' | 'end';
export function sfx(kind: Sfx) {
  if (!ctx || !sfxOn) return;
  const t = ctx.currentTime;
  switch (kind) {
    case 'click': blip(900, t, 0.05, 'sine', 0.12); break;
    case 'buy': blip(520, t, 0.08, 'triangle', 0.25); blip(390, t + 0.06, 0.1, 'triangle', 0.2); break;
    case 'sell': blip(660, t, 0.07, 'triangle', 0.22); blip(990, t + 0.06, 0.12, 'triangle', 0.22); break;
    case 'cash': [1046, 1318, 1568, 2093].forEach((f, i) => blip(f, t + i * 0.06, 0.18, 'sine', 0.2)); break;
    case 'whoosh': {
      const n = noise(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      bp.type = 'bandpass'; bp.Q.value = 1.5; bp.frequency.setValueAtTime(200, t); bp.frequency.exponentialRampToValueAtTime(3000, t + 0.9);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      n.connect(bp); bp.connect(g); g.connect(sfxBus); n.start(t); n.stop(t + 1.25);
      blip(80, t, 1.1, 'sawtooth', 0.08, 300);
      break;
    }
    case 'alarm': for (let i = 0; i < 3; i++) { blip(880, t + i * 0.28, 0.13, 'square', 0.1); blip(660, t + i * 0.28 + 0.14, 0.13, 'square', 0.1); } break;
    case 'good': [523, 659, 784].forEach((f, i) => blip(f, t + i * 0.09, 0.25, 'triangle', 0.22)); break;
    case 'bad': blip(330, t, 0.25, 'sawtooth', 0.12, 160); blip(220, t + 0.2, 0.4, 'sawtooth', 0.12, 90); break;
    case 'upgrade': [392, 523, 659, 784, 1046].forEach((f, i) => blip(f, t + i * 0.07, 0.3, 'triangle', 0.2)); break;
    case 'error': blip(200, t, 0.12, 'square', 0.08); break;
    case 'end': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => blip(f, t + i * 0.12, 0.4, 'triangle', 0.2)); break;
  }
}
