// The screen stays on while a run is played (Screen Wake Lock, where the browser has it).

/** The part of navigator this needs. */
export interface Waker { wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void>; addEventListener(type: 'release', f: () => void): void }> } }

/** want(true) asks for the lock once, want(false) gives it back. A refusal (low battery) is not asked again until play next begins. */
export function makeAwake(nav: Waker) {
  let wanted = false, asking = false, lock: { release(): Promise<void> } | null = null;
  async function ask(): Promise<void> {
    if (!nav.wakeLock || asking || lock) return;
    asking = true;
    try {
      const got = await nav.wakeLock.request('screen');
      if (wanted) { lock = got; got.addEventListener('release', () => { if (lock === got) lock = null; }); } else await got.release(); // play stopped while it was asked for
    } catch { /* refused: the game runs without it */ }
    asking = false;
  }
  return {
    /** Told at every tick whether a run is being played. */
    want(on: boolean): void {
      if (on === wanted) return;
      wanted = on;
      if (on) void ask(); else if (lock) { const was = lock; lock = null; was.release().catch(() => {}); }
    },
    get held(): boolean { return !!lock; },
  };
}
