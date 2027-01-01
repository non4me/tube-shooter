// A newcomer who knows only the prompts and their arrows, and does what they say 0.6 s late and nothing else: no aiming, no
// dodging, no firing unasked (design/acceptance.md, findings 1 and 2). Shared by tests/unit/first-minute.test.ts, where the
// hands are the rules' commands, and tools/check.mjs, where they are the page's own mouse, key and touch events.

/** Steps between seeing and doing: 600 ms. */
export const REACTION = 36;

/**
 * device: 'mouse', 'keys' or 'touch'. stray: the step of one net press nobody asked for.
 * Gives see(step, view): view is what the screen says, { text, to: the lane at the arrow's head or null, lane: the craft's }.
 * The answer: to (the lane to go to, or null), fire, down (the thumb is on the glass), net (what the net's button does now:
 * 'down', 'up', or 'tap' for a thumb).
 */
export function makeObedient(device, stray = -1) {
  const seen = [], touch = device === 'touch', queue = []; // queue: [step, act]
  let pinned = false, since = -1e9, arrived = -1, held = false, down = false, downAt = 0;
  /** A press and its letting go; what was on the screen before it was over is not answered again. */
  const press = step => { since = step + 8; if (touch) queue.push([step, 'lift'], [step + 4, 'tap']); else queue.push([step, 'up'], [step + 4, 'down'], [step + 8, 'up']); };
  return function see(step, view) {
    seen.push(view); const v = seen[seen.length - 1 - REACTION] || { text: '', to: null, lane: view.lane }, text = v.text, out = { to: null, fire: false, down: false, net: [] };
    const waited = step - since > REACTION;
    if (step === stray) press(step);
    if (queue.length) { /* the finger is busy */ }
    else if (/SWEEP/.test(text) || pinned) {
      if (!pinned) { if (waited) { pinned = true; since = step; arrived = -1; if (touch) queue.push([step, 'lift'], [step + 4, 'tap']); else queue.push([step, 'down']); } }
      else if (!/SWEEP/.test(text) && waited) { pinned = false; since = step; queue.push([step, touch ? 'lift' : 'up']); } // another prompt: the hand lets go
      else if (waited) {
        out.down = true; out.to = v.to;
        if (v.to !== null && v.to === view.lane) { if (arrived < 0) arrived = step; if (step - arrived >= REACTION) { pinned = false; since = step; queue.push([step, touch ? 'lift' : 'up']); } } else arrived = -1;
      }
    } else if (/AGAIN/.test(text)) { if (waited) press(step); }
    else if (/LET GO|LIFT/.test(text)) { if (waited) { if (touch && !down) press(step); else { queue.push([step, touch ? 'lift' : 'up']); since = step; } } }
    else { out.to = v.to; out.fire = /TO FIRE/.test(text); out.down = out.fire || v.to !== null && v.to !== view.lane; }
    while (queue.length && queue[0][0] <= step) {
      const act = queue.shift()[1];
      if (act === 'lift') continue; // below: the thumb is up while the queue is not empty
      if (act === 'up' && !held) continue;
      if (act === 'down') held = true; if (act === 'up') held = false;
      out.net.push(act);
    }
    if (touch) { // never a tap by mistake: a thumb set down stays for a quarter of a second
      const busy = queue.length > 0 || out.net.length > 0;
      if (busy) out.down = false; else if (down && step - downAt < 15) out.down = true;
      if (out.down && !down) downAt = step;
      down = out.down;
    }
    return out;
  };
}
