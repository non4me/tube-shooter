// Playwright: the single-file build opened from disk, driven through the game-state hook
// (src/hook.ts). npm run smoke runs only the @boot test.
import { expect, test, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const build = (query: string): string => `${pathToFileURL(resolve('dist-single/index.html')).href}?${query}`;

/** Opens the build and collects every page error and console error. */
async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(build(query));
  // Until the game installs its hook, window.game is the canvas (an element's id is a window property).
  await expect.poll(() => page.evaluate(() => typeof window.game?.step)).toBe('function');
  return errors;
}

test('boots to the title screen with no errors @boot', async ({ page }) => {
  const errors = await open(page, 'manual=1');
  expect(await page.evaluate(() => window.game!.scene)).toBe('title');
  const size = await page.locator('#game').boundingBox();
  expect(size && size.width > 0 && size.height > 0).toBe(true);
  expect(errors).toEqual([]);
});

test('a scripted run fires and moves, and the same seed repeats it exactly', async ({ page }) => {
  // ?manual=1 stops the loop, so only step() moves the game: one mechanism, no fake clock.
  async function run() {
    const errors = await open(page, 'manual=1&seed=7');
    const got = await page.evaluate(() => {
      const g = window.game!;
      g.press('Enter'); g.step(30);
      const lane = () => (g.state as { craft: { lane: number } }).craft.lane, from = lane();
      g.hold('Space', true); g.step(240); g.hold('Space', false);
      g.hold('ArrowRight', true); g.step(36); g.hold('ArrowRight', false);
      g.hold('Space', true); g.step(180); g.hold('Space', false);
      return { scene: g.scene, from, to: lane(), state: g.state as { score: number; t: number } };
    });
    expect(errors).toEqual([]);
    return got;
  }
  const first = await run();
  expect(first.scene).toBe('play');
  expect(first.to).not.toBe(first.from);
  expect(first.state.score).toBeGreaterThan(0);
  expect(await run()).toEqual(first);
});
