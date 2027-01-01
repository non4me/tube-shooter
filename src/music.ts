// The loom's beat (design/numbers.md section 10). bar() is the composition: what sounds in bar n at a level, always the
// same for the same n. makeMusic() plays it: each tick it hands the audio clock the notes of the next moment.
// Everything is in A minor pentatonic, as the sounds of play are, so a catch never clashes with the music.
import type { Tune } from './game/types';

export type Part = 'thump' | 'clack' | 'swish' | 'bass' | 'pluck' | 'drone';
/** at: sixteenths into the bar; note: semitones from A3; len: sixteenths. */
export interface Note { part: Part; at: number; vol: number; note: number; len: number; pan: number }

/** Sixteenths in a bar. */
export const STEPS = 16;
const PHRASE = 4, SECTION = 4; // bars, phrases
const A = 0, C = 3, D = 5, E = 7, G = 10;
const ROOTS = [[A, A, G, A], [A, C, D, A], [D, D, A, G], [C, G, D, A], [A, E, D, C], [A, G, C, D], [D, C, A, A]];
const THUMPS = [[0, 8], [0, 8, 14], [0, 7, 8], [0, 8, 10]], CLACKS = [[4, 12], [4, 11, 12], [4, 12, 15], [3, 4, 12], [4, 7, 12]], SWISHES = [[2, 10], [6, 14], [2, 10, 14]];
const BASSES = [[[0, 0], [6, 0], [8, 7]], [[0, 0], [3, 0], [8, 0], [14, 7]], [[0, 0], [8, 7], [11, 12]], [[0, 0], [10, 0]], [[0, 0], [6, 7], [8, 0], [12, 12]]];
/** Two bars each: [sixteenth, step of the pentatonic scale over A3], with room left in them. */
const LINES = [[[0, 2], [3, 3], [6, 2], [16, 1], [22, 0]], [[2, 0], [4, 1], [6, 2], [12, 3], [20, 2], [22, 1]], [[0, 3], [8, 2], [11, 1], [16, 2]], [[4, 1], [6, 2], [10, 1], [18, 0], [20, 1], [26, 2]], [[0, 0], [6, 2], [12, 1], [24, 0]], [[3, 2], [6, 2], [9, 3], [16, 2], [19, 1], [22, 0]]];
const SCALE = [A, C, D, E, G];
const scale = (i: number) => SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);

/** A fixed draw 0..n-1 for a place in the piece. */
const draw = (place: number, salt: number, n: number) => { let t = Math.imul(place + 1, 0x9E3779B1) ^ Math.imul(salt + 1, 0x85EBCA6B); t = Math.imul(t ^ (t >>> 15), 0xC2B2AE35); return ((t ^ (t >>> 13)) >>> 0) % n; };
/** A draw that is never the one before it. */
function fresh(place: number, salt: number, n: number): number { let last = -1; for (let p = Math.max(0, place - 8); p <= place; p++) { let d = draw(p, salt, n - 1); if (last >= 0 && d >= last) d++; last = d; } return last; }

/** Which layers a level has. */
export const layers = (tune: Tune, level: number): Part[] => ['thump', 'clack', 'swish', ...(level >= tune.musicBassAt ? ['bass' as const] : []), ...(level >= tune.musicPluckAt ? ['pluck' as const] : []), ...(level >= tune.musicDroneAt ? ['drone' as const] : [])];

/** Bar n of the piece at a level. Phrases of four bars, in sections of four phrases: A B A C. */
export function bar(tune: Tune, n: number, level: number): Note[] {
  const phrase = Math.floor(n / PHRASE), section = Math.floor(phrase / SECTION), b = n % PHRASE, turn = [0, 1, 0, 2][phrase % SECTION], out: Note[] = [], have = layers(tune, level);
  const pick = (salt: number, count: number) => (fresh(section, salt, count) + turn * (1 + draw(section, salt + 50, count - 1))) % count;
  const root = ROOTS[pick(0, ROOTS.length)][b], open = phrase % 8 === 6, last = b === PHRASE - 1;
  const add = (part: Part, at: number, vol: number, note = 0, len = 2, pan = 0) => { if (have.includes(part)) out.push({ part, at, vol, note, len, pan }); };
  for (const at of THUMPS[pick(1, THUMPS.length)]) add('thump', at, at % 8 ? 0.5 : 1);
  if (!open || last) for (const at of CLACKS[pick(2, CLACKS.length)]) add('clack', at, at % 4 ? 0.45 : 0.9, at % 8 === 4 ? A : E, 2, at % 8 > 4 ? 0.25 : -0.25);
  if (last && phrase % 2) for (const at of [13, 14]) add('clack', at, 0.4, at === 13 ? G : E); // the end of a pair of phrases
  SWISHES[pick(3, SWISHES.length)].forEach((at, i) => add('swish', at, at === 14 ? 0.6 : 1, 0, 4, (n + i) % 2 ? 0.55 : -0.55)); // the shuttle flies from side to side
  for (const [at, up] of BASSES[pick(4, BASSES.length)]) add('bass', at, at ? 0.75 : 1, root - 24 + (root > D ? 0 : 12) + (up === 12 && root <= D ? 0 : up === 7 && root === E ? 5 : up), 5); // over E the fourth: its fifth is outside the scale
  if (!open) { // call and answer: bars 1-2 state the line, 3-4 answer it a little lower, or rest
    const line = LINES[pick(5, LINES.length)], half = b >> 1, rest = half === 1 && draw(phrase, 7, 3) === 0;
    if (!rest) for (const [at, up] of line) if (at >> 4 === b % 2) add('pluck', at & 15, at % 8 ? 0.7 : 0.9, scale(up - (half ? draw(phrase, 8, 2) : 0) + (root === D ? 1 : 0)), 6, half ? 0.3 : -0.3);
  }
  if (b % 2 === 0) { add('drone', 0, 1, A - 12, 2 * STEPS); add('drone', 0, 0.6, (root === D ? D : E) - 12, 2 * STEPS, 0.2); }
  return out;
}

/** Beats a minute at a level. */
export const tempo = (tune: Tune, level: number): number => Math.min(tune.musicTempoMax, tune.musicTempo + tune.musicTempoStep * (level - 1));

/** What the music is told at each tick. */
export interface Now { playing: boolean; level: number; thread: boolean }

/** audio: the page's audio context, or null before the first key or click. */
export function makeMusic(tune: Tune, audio: () => BaseAudioContext | null) {
  let ac: BaseAudioContext = null!, bus: GainNode = null!, duck: GainNode = null!, on = true, running = false, ducked = false;
  let step = 0, next = 0, notes: Note[] = [], sounding: { src: AudioScheduledSourceNode; g: GainNode; end: number }[] = [];
  const buffers = new Map<string, AudioBuffer>();

  function ready(): boolean {
    const now = audio(); if (!now) return false;
    if (ac === now) return true;
    ac = now; buffers.clear();
    bus = ac.createGain(); duck = ac.createGain(); const soft = ac.createBiquadFilter(), softer = ac.createBiquadFilter(), room = ac.createBiquadFilter();
    soft.type = softer.type = 'lowpass'; soft.frequency.value = softer.frequency.value = 1100; soft.Q.value = softer.Q.value = -3; // 24 dB an octave: nothing sharp for a quarter of an hour, and the crackle and scissors above it stay clear
    room.type = 'peaking'; room.frequency.value = 720; room.Q.value = 0.9; room.gain.value = -9; // the lacewing's rising reed lives here
    bus.gain.value = 0; duck.connect(soft); soft.connect(softer); softer.connect(room); room.connect(bus); bus.connect(ac.destination);
    return true;
  }
  const volume = () => tune.volume * tune.musicVolume;
  let seed = 7; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 1073741823.5 - 1; };
  /** The samples of a part, made once for each pitch. */
  function buffer(part: Part, note: number): AudioBuffer {
    const key = part + note, had = buffers.get(key); if (had) return had;
    const sr = ac.sampleRate, f = 220 * Math.pow(2, note / 12), make = (s: number, fill: (d: Float32Array) => void) => { const b = ac.createBuffer(1, Math.ceil(s * sr), sr); fill(b.getChannelData(0)); buffers.set(key, b); return b; };
    if (part === 'thump') return make(0.24, d => { for (let i = 0, a = 0; i < d.length; i++) { const t = i / sr; a += 2 * Math.PI * (54 + 50 * Math.exp(-t * 38)) / sr; d[i] = Math.sin(a) * Math.exp(-t * 17) * Math.min(1, t * 500); } });
    if (part === 'clack') return make(0.12, d => { for (let i = 0, lp = 0; i < d.length; i++) { const t = i / sr; lp += (rnd() - lp) * 0.12; d[i] = (Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 1.52 * t) * 0.18) * Math.exp(-t * 55) * Math.min(1, t * 900) + lp * 0.5 * Math.exp(-t * 130); } });
    if (part === 'swish') return make(0.34, d => { for (let i = 0, lo = 0, hi = 0; i < d.length; i++) { const k = i / d.length, x = rnd(); lo += (x - lo) * (0.1 + 0.08 * Math.sin(Math.PI * k)); hi += (lo - hi) * 0.05; d[i] = (lo - hi) * Math.pow(Math.sin(Math.PI * k), 2) * 1.4; } });
    if (part === 'drone') return make(1, d => { const n = Math.round(f), w = 2 * Math.PI * n / sr; for (let i = 0; i < d.length; i++) d[i] = Math.sin(w * i) * 0.8 + Math.sin(2 * w * i) * 0.16; }); // whole waves: it loops
    return make(part === 'bass' ? 1.1 : 0.9, d => { // a string, dark for the bass
      const per = sr / f, len = Math.floor(per), line = new Float32Array(len), dark = part === 'bass' ? 0.12 : 0.22; let last = 0, sum = 0;
      for (let i = 0; i < len; i++) { last += (rnd() - last) * dark; line[i] = last; sum += last; } let top = 1e-6; for (let i = 0; i < len; i++) { line[i] -= sum / len; top = Math.max(top, Math.abs(line[i])); }
      const keep = Math.pow(0.03, 1 / (f * d.length / sr)), rate = len / per; // read at the true pitch: the loop is a whole number of samples long
      const raw = new Float32Array(d.length + len + 2); for (let i = 0; i < raw.length; i++) { if (i < len) raw[i] = line[i] / top; else raw[i] = (raw[i - len] + (i > len ? raw[i - len - 1] : raw[i - 1])) * 0.5 * keep; }
      for (let i = 0; i < d.length; i++) { const x = i * rate, k = Math.floor(x); d[i] = (raw[k] + (raw[k + 1] - raw[k]) * (x - k)) * Math.min(1, i / sr * 350) * Math.min(1, (d.length - i) / (sr * 0.08)); }
    });
  }
  const LEVEL: Record<Part, number> = { thump: 0.62, clack: 0.26, swish: 0.3, bass: 0.34, pluck: 0.2, drone: 0.11 };
  function sound(n: Note, t: number, sixteenth: number) {
    const src = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(), v = LEVEL[n.part] * n.vol;
    src.buffer = buffer(n.part, n.part === 'thump' || n.part === 'swish' ? 0 : n.note); p.pan.value = n.pan;
    let end = t + src.buffer.duration;
    if (n.part === 'drone') { // each swell runs into the next
      const long = n.len * sixteenth, edge = Math.min(0.8, long / 3); src.loop = true; end = t + long + edge;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + edge); g.gain.setValueAtTime(v, t + long); g.gain.linearRampToValueAtTime(0, end);
    } else g.gain.setValueAtTime(v, t);
    src.connect(g); g.connect(p); p.connect(duck); src.start(t); src.stop(end);
    sounding.push({ src, g, end });
  }
  /** Gives the clock every note before a time. A stall is skipped over, not played in a heap. */
  function schedule(until: number, level: number) {
    const now = ac.currentTime, sixteenth = 15 / tempo(tune, level);
    if (next < now) { const skip = Math.ceil((now - next) / sixteenth); step += skip; next += skip * sixteenth; notes = []; }
    for (; next < until; next += sixteenth, step++) {
      const at = step % STEPS; if (!at || !notes.length) notes = bar(tune, Math.floor(step / STEPS), level);
      for (const n of notes) if (n.at === at) sound(n, next, sixteenth);
    }
    sounding = sounding.filter(s => s.end > now);
  }
  /** Silence at once; the piece goes on from here. */
  function stop() {
    if (!running) return;
    running = false; const now = ac.currentTime;
    bus.gain.cancelScheduledValues(now); bus.gain.setTargetAtTime(0, now, 0.015);
    for (const s of sounding) try { s.src.stop(now + 0.08); } catch { /* ended */ }
    sounding = [];
  }
  /** Each tick: begins, goes on or falls silent. */
  function update(now: Now) {
    if (!on || !now.playing) { stop(); return; }
    if (!ready() || (ac.state !== 'running' && !(typeof OfflineAudioContext !== 'undefined' && ac instanceof OfflineAudioContext))) return;
    const t = ac.currentTime;
    if (!running) { running = true; step -= step % 4; notes = []; next = t + 0.06; bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(volume(), t + 0.08, 0.02); duck.gain.cancelScheduledValues(t); duck.gain.setValueAtTime(1, t); ducked = false; }
    if (ducked !== now.thread) { ducked = now.thread; duck.gain.setTargetAtTime(ducked ? tune.musicDuck : 1, t, ducked ? 0.03 : 0.15); }
    schedule(t + tune.musicAhead, now.level);
  }
  return {
    update, stop,
    /** The MUSIC switch. */
    setOn(v: boolean) { on = v; if (!on) stop(); },
    /** A new run begins the piece again. */
    restart() { stop(); step = 0; notes = []; },
    /** A value moved on the tweak panel. */
    refresh() { if (running) bus.gain.setTargetAtTime(volume(), ac.currentTime, 0.02); },
    get running() { return running; }, get ducked() { return ducked; },
  };
}
