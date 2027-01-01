// The music and the warnings as numbers, for somebody who cannot hear them: node tools/listen.mjs [--wav DIR]
// Renders a minute of levels 1, 5 and 10 in an OfflineAudioContext, in the checks' headless
// Chrome, with the game's own src/music.ts and src/sound.ts. Ends with code 1 when
//   a sample reaches 1.0, a 3 s stretch is more than 3 dB from the minute's own loudness, the part above 4 kHz is within 30 dB of it,
//   a busy moment with the effects on top clips, a pause is not silent,
//   or a warning is less than 6 dB over the music in its own band against the LOUDEST moment of the minute as long as itself.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { launch } from './check.mjs';

const LIMITS = { peak: 1, steadyDb: 3, overDb: 6, highDb: -30 }; // highDb: all above 4 kHz, against the whole
const root = fileURLToPath(new URL('..', import.meta.url)), at = process.argv.indexOf('--wav'), WAV = at > 0 ? process.argv[at + 1] : '';
const entry = '\0listen', bundle = await build({ root, configFile: false, logLevel: 'error', plugins: [{ name: 'listen', enforce: 'pre', resolveId: i => i.endsWith('listen-entry') ? entry : null, load: i => i === entry ? `export { makeMusic } from '${root}src/music.ts'; export { makeSound } from '${root}src/sound.ts';` : null }], build: { write: false, minify: false, lib: { entry: 'listen-entry', name: 'game_audio', formats: ['iife'] } } });
const code = (Array.isArray(bundle) ? bundle[0] : bundle).output[0].code;
const tune = Object.fromEntries(Object.entries(JSON.parse(readFileSync(root + 'data/config.json', 'utf8'))).map(([k, v]) => [k, v.value]));

/** In the page. Renders, measures and gives numbers. */
async function measure(tune, limits, wantWav) {
  const SR = 44100, db = x => 20 * Math.log10(Math.max(x, 1e-9)), mono = b => { const l = b.getChannelData(0), r = b.getChannelData(1), o = new Float32Array(l.length); for (let i = 0; i < o.length; i++) o[i] = Math.hypot(l[i], r[i]) / Math.SQRT2 * Math.sign(l[i] + r[i] || 1); return o; };
  const rms = (d, a, b) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / (b - a)); };
  async function music(level, seconds, thread = false) { // ahead: the whole minute at once, as an offline clock does not run
    const ac = new OfflineAudioContext(2, SR * seconds, SR), m = game_audio.makeMusic({ ...tune, musicAhead: seconds }, () => ac);
    m.update({ playing: true, level, thread }); return ac.startRendering();
  }
  async function effect(name, o, seconds) { const ac = new OfflineAudioContext(2, Math.ceil(SR * seconds), SR); window.GAME_AUDIO = ac; const s = game_audio.makeSound(tune); s.start(); s.play(name, o); return ac.startRendering(); }
  /** The same sound through a band: two band edges, 24 dB an octave. */
  async function band(b, lo, hi) { const ac = new OfflineAudioContext(2, b.length, SR), s = ac.createBufferSource(); s.buffer = b; let n = s; for (const [type, f] of [['highpass', lo], ['highpass', lo], ['lowpass', hi], ['lowpass', hi]]) { const q = ac.createBiquadFilter(); q.type = type; q.frequency.value = f; n.connect(q); n = q; } n.connect(ac.destination); s.start(); return ac.startRendering(); }
  const warnings = [['lighting up', 'light', { time: 0.6 / 1.75 }, 0.6 / 1.75, 450, 1000], ['cut', 'cut', {}, 0.12, 3000, 7000], ['landed, gnawing', 'crackle', {}, 0.16, 1400, 4000], ['earwig opens', 'call', {}, 0.3, 1200, 4500], ['cocoon about to fall', 'warn', { time: 2 / 1.75 }, 0.09, 650, 1000], ['cocoon falls', 'fall', {}, 0.6, 500, 2200], ['spit', 'spit', {}, 0.15, 600, 4500]];
  const out = { levels: [], warnings: [], bad: [], wav: {} }, minutes = {};
  for (const level of [1, 5, 10]) {
    const b = minutes[level] = await music(level, 60), d = mono(b); let peak = 0; for (const c of [0, 1]) for (const x of b.getChannelData(c)) peak = Math.max(peak, Math.abs(x));
    const from = SR, whole = rms(d, from, d.length), parts = []; for (let i = from; i + 3 * SR <= d.length; i += SR) parts.push(db(rms(d, i, i + 3 * SR)) - db(whole));
    const high = db(rms(mono(await band(b, 4000, 20000)), from, d.length)) - db(whole), ducked = db(rms(mono(await music(level, 20, true)), SR, 20 * SR)) - db(rms(d, SR, 20 * SR));
    out.levels.push({ level, peak: +peak.toFixed(3), 'rms dBFS': +db(whole).toFixed(1), 'quietest 3 s': +Math.min(...parts).toFixed(1), 'loudest 3 s': +Math.max(...parts).toFixed(1), 'over 4 kHz': +high.toFixed(1), 'thread out': +ducked.toFixed(1) });
    if (peak >= limits.peak) out.bad.push(`level ${level} clips`); if (Math.max(...parts.map(Math.abs)) > limits.steadyDb) out.bad.push(`level ${level}: loudness is not steady`); if (high > limits.highDb) out.bad.push(`level ${level}: a harsh high end`);
    if (wantWav) { const l = b.getChannelData(0), r = b.getChannelData(1), v = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { v[2 * i] = l[i] * 32767; v[2 * i + 1] = r[i] * 32767; } let s = ''; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); out.wav[level] = btoa(s); }
  }
  for (const [what, name, o, seconds, lo, hi] of warnings) {
    const w = await effect(name, o, seconds + 0.4), win = Math.round(seconds * SR), own = rms(mono(await band(w, lo, hi)), 0, win), row = { warning: what, band: `${lo}-${hi} Hz`, 'dBFS there': +db(own).toFixed(1) };
    let all = 0; for (const x of w.getChannelData(0)) all = Math.max(all, Math.abs(x)); row.peak = +all.toFixed(2);
    for (const level of [1, 5, 10]) { const d = mono(await band(minutes[level], lo, hi)); let top = 0; for (let i = SR; i + win <= d.length; i += win >> 2) top = Math.max(top, rms(d, i, i + win)); row[`over level ${level}`] = +(db(own) - db(top)).toFixed(1); if (db(own) - db(top) < limits.overDb) out.bad.push(`${what}: only ${(db(own) - db(top)).toFixed(1)} dB over the music of level ${level}`); }
    out.warnings.push(row);
  }
  { // a busy moment: everything level 10 can sound at once, over the music, for 6 s; then a pause, which must be silence
    const ac = new OfflineAudioContext(2, SR * 8, SR); window.GAME_AUDIO = ac; const s = game_audio.makeSound(tune), m = game_audio.makeMusic({ ...tune, musicAhead: 0.2 }, () => ac); s.start();
    for (let k = 1; k < 120; k++) void ac.suspend(k * 0.05).then(() => { m.update({ playing: true, level: 10, thread: false }); if (k % 2) s.play('shot'); if (k % 5 === 0) s.play('kill', { note: 'E5' }); if (k % 6 === 0) s.play('crackle'); if (k % 17 === 0) s.play('light', { time: 0.34 }); if (k % 19 === 0) s.play('spit'); if (k % 40 === 0) { s.play('drop'); s.play('catch', { notes: ['A4', 'C5', 'E5', 'A3', 'A4', 'A4'] }); } if (k % 50 === 0) s.play('eat'); ac.resume(); });
    void ac.suspend(6).then(() => { m.stop(); ac.resume(); });
    const b = await ac.startRendering(), d = mono(b); let peak = 0; for (const c of [0, 1]) for (const x of b.getChannelData(c)) peak = Math.max(peak, Math.abs(x));
    out.busy = { 'busy mix, peak': +peak.toFixed(2), 'before the pause, dBFS': +db(rms(d, 2 * SR, 6 * SR)).toFixed(1), 'from 1 s after the pause': +db(rms(d, 7 * SR, 8 * SR)).toFixed(1) };
    if (peak >= limits.peak) out.bad.push('a busy moment clips'); if (db(rms(d, 7 * SR, 8 * SR)) > -90) out.bad.push('the pause is not silent');
    // a stall of 1.5 s: the notes missed are skipped, not heaped up
    const a2 = new OfflineAudioContext(2, SR * 4, SR), m2 = game_audio.makeMusic({ ...tune, musicAhead: 0.2 }, () => a2); for (let k = 1; k < 78; k++) if (k < 20 || k > 50) void a2.suspend(k * 0.05).then(() => { m2.update({ playing: true, level: 10, thread: false }); a2.resume(); });
    const e = await a2.startRendering(); peak = 0; for (const x of e.getChannelData(0)) peak = Math.max(peak, Math.abs(x)); out.busy['after a stall, peak'] = +peak.toFixed(2); if (peak > 0.35) out.bad.push('a stall heaps the notes up');
  }
  return out;
}

const browser = await launch('computer');
try {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const r = await Promise.race([browser.send('Runtime.evaluate', { expression: `${code};window.game_audio=game_audio;(${measure})(${JSON.stringify(tune)}, ${JSON.stringify(LIMITS)}, ${!!WAV})`, awaitPromise: true, returnByValue: true }, sessionId)]);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  const { levels, warnings, busy, bad, wav } = r.result.value; console.log('The music, a minute each (dB against its own minute):'); console.table(levels); console.log('Each warning in its band, against the loudest moment of the music there:'); console.table(warnings); console.table([busy]);
  if (WAV) { mkdirSync(WAV, { recursive: true }); for (const [level, s] of Object.entries(wav)) { const d = Buffer.from(s, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); writeFileSync(`${WAV}/level-${level}.wav`, Buffer.concat([h, d])); } }
  for (const b of bad) console.log('FAIL  ' + b); console.log(bad.length ? `${bad.length} failed` : 'all within the limits'); process.exitCode = bad.length ? 1 : 0;
} finally { await browser.close(); }
