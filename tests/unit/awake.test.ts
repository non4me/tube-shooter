// The screen stays awake in play and only then.
import { describe, expect, it } from 'vitest';
import { makeAwake } from '../../src/awake';

/** A phone that counts its locks; answer() lets a request through. */
function phone(refuse = false) {
  const got = { asked: 0, out: 0 }; let go: (() => void)[] = [], gone: (() => void)[] = [];
  const nav = { wakeLock: { request: () => { got.asked++; return new Promise<{ release(): Promise<void>; addEventListener(t: 'release', f: () => void): void }>((done, fail) => go.push(() => { if (refuse) fail(new Error('NotAllowedError')); else { got.out++; done({ release: async () => { got.out--; }, addEventListener: (_, f) => gone.push(f) }); } })); } } };
  const answer = async () => { go.forEach(f => f()); go = []; for (let i = 0; i < 5; i++) await Promise.resolve(); };
  return { nav, got, answer, taken: () => { got.out--; gone.forEach(f => f()); gone = []; } };
}

describe('wake lock', () => {
  it('is asked for once in play and given back on pause', async () => {
    const p = phone(), a = makeAwake(p.nav); a.want(true); a.want(true); await p.answer(); expect([p.got.asked, p.got.out, a.held]).toEqual([1, 1, true]);
    a.want(false); expect([p.got.out, a.held]).toEqual([0, false]);
  });
  it('a lock that comes after the pause is given back', async () => { const p = phone(), a = makeAwake(p.nav); a.want(true); a.want(false); await p.answer(); expect([p.got.asked, p.got.out, a.held]).toEqual([1, 0, false]); });
  it('one the system took away is asked for again at the next play', async () => { const p = phone(), a = makeAwake(p.nav); a.want(true); await p.answer(); p.taken(); expect(a.held).toBe(false); a.want(false); a.want(true); await p.answer(); expect([p.got.asked, p.got.out]).toEqual([2, 1]); });
  it('a refusal or a browser without it stops nothing', async () => { const p = phone(true), a = makeAwake(p.nav); a.want(true); await p.answer(); expect(a.held).toBe(false); a.want(false); expect(() => makeAwake({}).want(true)).not.toThrow(); });
});
