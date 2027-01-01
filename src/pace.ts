// Keeps the picture's pace by itself (design/numbers.md section 10): when frames come late for two seconds of play, the
// drawing density goes one step down. It never goes up again while the page is open, but for one case: a step that did not
// help is taken back once, and then nothing more is tried (a browser that holds every page at 30 a second, to save power).
import type { Tune } from './game/types';

export interface Pace {
  /** A frame of play came dt seconds after the last one. Gives the new density (a part of full) when it changes, else 0. */
  frame(dt: number): number;
  /** Play was interrupted: what was counted is forgotten. */
  rest(): void;
  readonly density: number;
}

/** Counts frames in windows of tune.paceWindow seconds. */
export function makePace(tune: Tune): Pace {
  let density = 1, steps = 0, time = 0, frames = 0, late = 0, wait = tune.paceSettle, done = false, before = 0;
  const clear = () => { time = frames = late = 0; };
  return {
    get density() { return density; },
    rest() { clear(); wait = tune.paceSettle; },
    frame(dt) {
      if (done || dt <= 0 || dt > tune.paceStall) return 0; // a stall is not a pace
      if (wait > 0) { wait -= dt; return 0; }
      time += dt; frames++; if (dt > tune.paceLate) late++;
      if (time < tune.paceWindow) return 0;
      const mean = time / frames, bad = late >= frames * tune.paceShare; clear();
      if (before) { // did the last step help?
        const helped = mean < before * tune.paceGain; before = 0;
        if (!helped && bad) { done = true; density /= tune.paceStep; wait = tune.paceSettle; return density; }
      }
      if (!bad) return 0;
      if (steps >= tune.paceSteps) { done = true; return 0; }
      steps++; before = mean; density *= tune.paceStep; wait = tune.paceSettle; return density;
    },
  };
}
