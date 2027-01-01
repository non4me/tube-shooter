// What the screens, the input and the loop share: the parts of one page's game, what is kept between
// visits (design/numbers.md section 9) and where the player is now.
import { TABLES, tune } from './config';
import { makeRules } from './game/rules';
import type { GameEvent, State } from './game/types';
import { makeLook } from './look/look';
import { makeMusic } from './music';
import { makeSound } from './sound';

export type Scene = 'title' | 'play' | 'pause' | 'over' | 'figures';
/** The layout: any fine pointer means a mouse. */
export type Layout = 'mouse' | 'touch';
export interface Button { id: string; x: number; y: number; w: number; h: number }

export const STEP = 1 / 60;
export const canvas = document.getElementById('game') as HTMLCanvasElement;

const SAVE = 'hollow-loom.v1';
/** reduced: less flashing; the system's wish until the player uses the switch. */
export const settings = { sound: true, music: true, reduced: typeof window.matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches };
/** reduced: only what the player chose, or the system's later wish would go unheard. Before 1.0.0 an unchosen false was saved too: it counts only with `chosen`. */
export const kept = { best: 0, reduced: undefined as boolean | undefined };
try {
  const s = JSON.parse(localStorage.getItem(SAVE) || '{}');
  if (Number.isFinite(s.best)) kept.best = s.best;
  if (typeof s.sound === 'boolean') settings.sound = s.sound;
  if (typeof s.music === 'boolean') settings.music = s.music;
  if (s.reduced === true || s.reduced === false && s.chosen) settings.reduced = kept.reduced = s.reduced;
} catch { /* the game runs without it */ }
export function save(): void { try { localStorage.setItem(SAVE, JSON.stringify({ best: kept.best, sound: settings.sound, music: settings.music, reduced: kept.reduced, chosen: kept.reduced !== undefined })); } catch { /* refused */ } }

export const rules = makeRules(tune, TABLES), look = makeLook(canvas, tune, TABLES, settings), sound = makeSound(tune), music = makeMusic(tune, sound.audio);
sound.setOn(settings.sound); music.setOn(settings.music);
addEventListener('tune', () => { sound.refresh(); music.refresh(); }); // the tweak panel (an add-on) moved a value

// The mode is the layout (numbers 3): any fine pointer means a mouse, and a mouse comes first. Use corrects a wrong report.
export const finePointer: Pick<MediaQueryList, 'matches'> & Partial<MediaQueryList> = typeof window.matchMedia === 'function' ? matchMedia('(any-pointer: fine)') : { matches: true };

export const app = {
  scene: 'title' as Scene,
  /** The run: null only before the title is set up. */
  G: null as unknown as State,
  sceneT: 0,
  /** Seconds of steps, the only clock the input uses. */
  now: 0,
  freeze: 0, resumeT: 0, gnawT: 0, newBest: false,
  /** The best score before this run beat it. */
  wasBest: 0,
  /** The rules' events, for a check. */
  events: [] as GameEvent[],
  /** Prompts finished stay away until the page is reloaded. */
  learned: { move: 0, fire: false, net: false },
  mode: (finePointer.matches ? 'mouse' : 'touch') as Layout,
  /** A real mouse has moved or clicked. */
  mouseShown: false,
  /** The last one used: only the prompts' wording in mouse mode. */
  device: (finePointer.matches ? 'mouse' : 'touch') as Layout | 'keys',
  /** The buttons on the screen: listed again with every picture. */
  buttons: [] as Button[],
};
export const buttonAt = (x: number, y: number): Button | undefined => app.buttons.find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
