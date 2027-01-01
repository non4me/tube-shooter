// Every sound is a line in SOUNDS: a list of parts, each one voice. Add a sound by adding a line.
//   tone   wave, f (Hz, or [from, to]), dur, at (start, s), vol, attack
//   pluck  a string (Karplus-Strong), note, dur, at, vol, bend (end pitch, as a ratio)
//   noise  f or [from, to] band centre, q, dur, at, vol, grain (0..1: dry crackle instead of hiss)
//   bell   note, dur, at, vol
import type { Tune } from './game/types';

type Freq = number | number[];
interface Part {
  tone?: 1; pluck?: 1; noise?: 1; bell?: 1;
  wave?: OscillatorType; f?: Freq; note?: string; dur: number; at?: number; vol: number; attack?: number;
  q?: number; grain?: number; bend?: number;
}
/** What a sound may be told about the moment. */
export interface SoundOptions { note?: string; notes?: string[]; time?: number; laid?: number }
interface Voice { src: AudioScheduledSourceNode; g: GainNode; end: number }

const NOTE: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
const hz = (n: number | string) => typeof n === 'number' ? n : 440 * Math.pow(2, (NOTE[n[0]] + 12 * (Number(n[1]) - 4)) / 12);
const SCALE = ['A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5']; // the string, tighter each lane
const wood = (at: number, f: number, vol: number): Part => ({ tone: 1, wave: 'triangle', f: [f, f * 0.55], dur: 0.06, at, vol });

export const SOUNDS: Record<string, Part[] | ((o: SoundOptions) => Part[])> = {
  shot: [{ tone: 1, wave: 'triangle', f: [420, 260], dur: 0.05, vol: 0.22 }],
  button: [{ tone: 1, wave: 'triangle', f: [420, 260], dur: 0.05, vol: 0.3 }],
  kill: o => [{ noise: 1, f: 1800, q: 1.1, dur: 0.09, vol: 0.5 }, { pluck: 1, note: o.note, dur: 0.45, vol: 0.42 }],
  hit: [{ tone: 1, wave: 'sine', f: [150, 120], dur: 0.06, vol: 0.5 }, { noise: 1, f: 700, q: 2, dur: 0.03, vol: 0.15 }],
  dodge: [{ noise: 1, f: [2000, 4000], q: 3, dur: 0.1, vol: 0.22 }],
  light: o => [{ tone: 1, wave: 'sine', f: [500, 900], dur: o.time!, vol: 0.13, attack: 0.5 }, { tone: 1, wave: 'triangle', f: [502, 904], dur: o.time!, vol: 0.05, attack: 0.6 }],
  spit: [{ noise: 1, f: 3200, q: 0.8, dur: 0.08, vol: 0.25 }, { tone: 1, wave: 'sine', f: [1200, 600], dur: 0.15, vol: 0.22 }],
  pin: [{ tone: 1, wave: 'square', f: [200, 120], dur: 0.025, vol: 0.3 }, { pluck: 1, note: 'A3', dur: 0.5, vol: 0.5, at: 0.01 }],
  string: o => [{ pluck: 1, note: SCALE[Math.min(SCALE.length, o.laid!) - 1], dur: 0.32, vol: 0.45 }],
  taut: [0, 0.03, 0.055, 0.075].map((at, i): Part => ({ noise: 1, f: 620 + i * 90, q: 9, dur: 0.03, at, vol: 0.5 })),
  dry: [{ tone: 1, wave: 'triangle', f: [310, 250], dur: 0.025, vol: 0.18 }],
  drop: [{ noise: 1, f: [800, 150], q: 0.9, dur: 0.35, vol: 0.55 }],
  catch: o => o.notes!.slice(0, 8).map((note, i): Part => ({ pluck: 1, note, dur: 0.5, at: 0.03 + i * 0.05, vol: 0.45 }))
    .concat(o.notes!.length >= 3 ? [{ bell: 1, note: 'A5', dur: 0.9, at: 0.05 + Math.min(8, o.notes!.length) * 0.05, vol: 0.22 }] : []),
  cut: [{ noise: 1, f: 5200, q: 2, dur: 0.03, vol: 0.5 }, { noise: 1, f: 4300, q: 2, dur: 0.04, at: 0.07, vol: 0.5 }, { pluck: 1, note: 'A3', dur: 0.3, at: 0.08, vol: 0.55, bend: 0.5 }],
  crackle: [{ noise: 1, f: 2400, q: 0.7, dur: 0.16, vol: 0.34, grain: 0.03 }],
  call: [{ noise: 1, f: [1400, 3400], q: 4, dur: 0.1, vol: 0.5 }, { noise: 1, f: [1700, 4000], q: 4, dur: 0.16, at: 0.13, vol: 0.55 }, { tone: 1, wave: 'triangle', f: [310, 620], dur: 0.3, vol: 0.16, attack: 0.5 }],
  warn: o => [0, 0.3, 0.55, 0.75, 0.9].map((k): Part => ({ tone: 1, wave: 'triangle', f: [880, 740], dur: 0.09, at: k * o.time!, vol: 0.2 })),
  fall: [{ tone: 1, wave: 'sine', f: [1100, 300], dur: 0.6, vol: 0.2 }, { noise: 1, f: [1800, 500], q: 1.2, dur: 0.6, vol: 0.3 }],
  eat: [{ tone: 1, wave: 'sine', f: [140, 60], dur: 0.3, vol: 0.55 }, { noise: 1, f: [700, 2200], q: 0.7, dur: 0.45, vol: 0.6, grain: 0.4 }],
  reedshot: [{ tone: 1, wave: 'triangle', f: [420, 260], dur: 0.05, vol: 0.18 }, { tone: 1, wave: 'triangle', f: [630, 390], dur: 0.05, vol: 0.1 }],
  reed: ['A4', 'C5', 'E5'].map((note, i): Part => ({ pluck: 1, note, dur: 0.6, at: 0.42 + i * 0.07, vol: 0.45 })),
  reedEnd: ['E5', 'A4'].map((note, i): Part => ({ pluck: 1, note, dur: 0.3, at: i * 0.09, vol: 0.28 })),
  hole: [{ noise: 1, f: [900, 2600], q: 0.8, dur: 0.3, vol: 0.55, grain: 0.35 }],
  mend: [{ pluck: 1, note: 'E4', dur: 0.2, at: 0.1, vol: 0.3 }, { pluck: 1, note: 'A4', dur: 0.25, at: 0.2, vol: 0.3 }],
  death: [{ tone: 1, wave: 'square', f: [190, 60], dur: 0.05, vol: 0.5 }, { noise: 1, f: 1100, q: 0.8, dur: 0.09, vol: 0.7 },
    { tone: 1, wave: 'triangle', f: [330, 165], dur: 0.8, at: 0.05, vol: 0.2 }, { tone: 1, wave: 'triangle', f: [392, 187], dur: 0.8, at: 0.05, vol: 0.16 }, { tone: 1, wave: 'triangle', f: [449, 211], dur: 0.8, at: 0.05, vol: 0.14 }],
  extra: ['A5', 'C6', 'E6'].map((note, i): Part => ({ bell: 1, note, dur: 0.8, at: i * 0.12, vol: 0.26 })),
  clear: ['A3', 'C4', 'E4', 'A4'].map((note, i): Part => ({ tone: 1, wave: 'triangle', f: hz(note), dur: 0.6, at: i * 0.015, vol: 0.16, attack: 0.08 })),
  tube: [0, 0.11, 0.2, 0.33, 0.44, 0.53, 0.66, 0.77, 0.86].map((at, i) => wood(at, [260, 210, 330][i % 3], 0.24)).concat([{ noise: 1 as const, f: [300, 900], q: 0.8, dur: 0.9, vol: 0.14 }]),
  over: ['E4', 'D4', 'C4', 'A3'].map((note, i): Part => ({ pluck: 1, note, dur: i === 3 ? 0.9 : 0.5, at: i * 0.36, vol: 0.5 })),
};

/** play(name, options) through one audio context; at most tune.voices at once. */
export function makeSound(tune: Tune) {
  let ac: AudioContext = null!, out: GainNode = null!, on = true, voices: Voice[] = []; // null until the first key or click
  const noises: Record<string, AudioBuffer> = {}, strings: Record<string, { b: AudioBuffer; tune: number }> = {};
  function start() { // on the first key or click
    if (!ac) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!window.GAME_AUDIO && !AC) return;
      try { ac = window.GAME_AUDIO || new AC!(); } catch (e) { return; }
      out = ac.createGain(); out.gain.value = on ? tune.volume : 0; out.connect(ac.destination);
    }
    if (ac.state === 'suspended' && ac.resume) { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); }
  }
  function setOn(v: boolean) { on = v; if (out) out.gain.value = on ? tune.volume : 0; }
  let r = 1; const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647 * 2 - 1; };
  function noiseBuffer(grain?: number) {
    const key = 'n' + (grain || 0);
    if (!noises[key]) {
      const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0);
      if (!grain) for (let i = 0; i < d.length; i++) d[i] = rnd();
      else for (let i = 0, a = 0; i < d.length; i++) { if (Math.abs(rnd()) < grain * 0.02) a = 1; d[i] = rnd() * a * 2; a *= 0.985; }
      noises[key] = b;
    }
    return noises[key];
  }
  function stringBuffer(f: number, dur: number) {
    const key = 's' + Math.round(f) + '_' + dur;
    if (!strings[key]) {
      const sr = ac.sampleRate, n = Math.ceil(sr * dur), per = sr / f, len = Math.floor(per), line = new Float32Array(len);
      const b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = last * 0.35 + rnd() * 0.65; line[i] = last * (i < len * 0.5 ? 1 : 0.6); }
      const keep = Math.pow(0.02, 1 / (f * dur));
      for (let i = 0, k = 0; i < n; i++) { const m = (k + 1) % len, v = line[k]; d[i] = v * Math.min(1, (n - i) / (sr * 0.02)); line[k] = (v * 0.5 + line[m] * 0.5) * keep; k = m; }
      strings[key] = { b, tune: f / (sr / (len + 0.5)) };
    }
    return strings[key];
  }
  function voice(src: AudioScheduledSourceNode, chain: AudioNode[], t: number, dur: number, vol: number, attack?: number) {
    const g = ac.createGain(), a = Math.min(dur * 0.9, attack ? dur * attack : 0.002);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    let node: AudioNode = src; for (const c of chain) { node.connect(c); node = c; }
    node.connect(g); g.connect(out);
    src.start(t); src.stop(t + dur + 0.02);
    const now = ac.currentTime;
    voices = voices.filter(v => v.end > now);
    while (voices.length >= tune.voices) { const old = voices.shift()!; try { old.g.gain.cancelScheduledValues(now); old.g.gain.setTargetAtTime(0, now, 0.004); old.src.stop(now + 0.02); } catch (e) { /* ended */ } }
    voices.push({ src, g, end: t + dur });
  }
  const ramp = (param: AudioParam, f: Freq, t: number, dur: number) => { if (Array.isArray(f)) { param.setValueAtTime(f[0], t); param.exponentialRampToValueAtTime(f[1], t + dur); } else param.setValueAtTime(f, t); };
  function play(name: string, o?: SoundOptions) {
    if (!ac || !on || !SOUNDS[name] || (ac.state !== 'running' && !window.GAME_AUDIO)) return; // nothing piles up before the browser lets sound start
    const line = SOUNDS[name], parts = typeof line === 'function' ? line(o || {}) : line;
    for (const p of parts) {
      const t = ac.currentTime + 0.002 + (p.at || 0);
      if (p.tone) {
        const s = ac.createOscillator(); s.type = p.wave!; ramp(s.frequency, p.f!, t, p.dur);
        voice(s, [], t, p.dur, p.vol, p.attack);
      } else if (p.noise) {
        const s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noiseBuffer(p.grain); s.loop = true;
        b.type = 'bandpass'; b.Q.value = p.q || 1; ramp(b.frequency, p.f!, t, p.dur);
        voice(s, [b], t, p.dur, p.vol * (p.q! > 2 ? 1.6 : 1));
      } else if (p.pluck) {
        const s = ac.createBufferSource(), sb = stringBuffer(hz(p.note!), p.dur); s.buffer = sb.b;
        if (p.bend) ramp(s.playbackRate, [sb.tune, sb.tune * p.bend], t, p.dur); else s.playbackRate.setValueAtTime(sb.tune, t);
        voice(s, [], t, p.dur, p.vol * 1.5);
      } else if (p.bell) {
        const s = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), f = hz(p.note!); // one voice: a struck bell by FM
        s.type = 'sine'; s.frequency.setValueAtTime(f, t); m.frequency.setValueAtTime(f * 2.76, t);
        mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + p.dur * 0.6);
        m.connect(mg); mg.connect(s.frequency); m.start(t); m.stop(t + p.dur);
        voice(s, [], t, p.dur, p.vol);
      }
    }
  }
  return { start, setOn, play, /** The audio context, or null before the first key or click. */ audio: () => ac as AudioContext | null, refresh: () => setOn(on), SOUNDS };
}
