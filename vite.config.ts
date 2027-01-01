// npm run build        -> dist/: the folder build, for shipping (itch.io, a website)
// npm run build:single -> dist-single/index.html: one file with everything
//                         inlined, which every check opens from disk
// Vitest reads the test block; Playwright has its own config.
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

const PAGE = ['icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'share.png', 'manifest.webmanifest'];
const SITE = 'https://arcade.troyanenko.com/'; // a shared link's picture needs its whole address

/** The page's own files (assets/page/, drawn by tools/page-files.mjs): beside index.html under their own names, as the
 *  manifest and other sites ask for them by name. The single file has only the icon, inside it. */
function pageFiles(single: boolean) {
  const read = (name: string) => readFileSync(new URL(`assets/page/${name}`, import.meta.url));
  const meta = (key: string, name: string, content: string) => `<meta ${key}="${name}" content="${content}">`;
  const title = 'Hollow Loom', about = 'Shoot the moths that climb the silk tube, or spare them for one big net. A free arcade game for computer and phone.';
  const tags = (at: string) => [
    `<link rel="icon" type="image/svg+xml" href="${at}icon.svg">`, `<link rel="apple-touch-icon" href="${at}icon-180.png">`, `<link rel="manifest" href="${at}manifest.webmanifest">`,
    meta('name', 'mobile-web-app-capable', 'yes'), meta('name', 'apple-mobile-web-app-capable', 'yes'), meta('name', 'apple-mobile-web-app-title', title), meta('name', 'apple-mobile-web-app-status-bar-style', 'black-translucent'),
    meta('property', 'og:type', 'website'), meta('property', 'og:title', title), meta('property', 'og:description', about), meta('property', 'og:url', SITE), meta('property', 'og:image', SITE + 'share.png'),
    meta('property', 'og:image:width', '1200'), meta('property', 'og:image:height', '630'), meta('property', 'og:image:alt', 'The Hollow Loom shuttle on the rim of a silk tube, three moths climbing toward it'), meta('name', 'twitter:card', 'summary_large_image'),
  ];
  let dev = false;
  return {
    name: 'page-files',
    configResolved(c: { command: string }) { dev = c.command === 'serve'; },
    transformIndexHtml: { order: 'post' as const, handler: (html: string) => html.replace(/<!-- page-files:.*?-->/, () => single ? `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${read('icon.svg').toString('base64')}">` : tags(dev ? 'assets/page/' : './').join('\n')) },
    generateBundle(this: { emitFile(f: { type: 'asset'; fileName: string; source: Uint8Array }): string }) { if (!single) for (const name of PAGE) this.emitFile({ type: 'asset', fileName: name, source: read(name) }); },
  };
}

export default defineConfig(({ mode }) => ({
  // Relative paths, so the build works from any folder, itch.io included.
  base: './',
  // Assets are imported in the code (new URL('../assets/x.png', import.meta.url)),
  // so Vite hashes them and the single file inlines them. A public folder would
  // not be inlined, so there is none.
  publicDir: false,
  plugins: mode === 'single' ? [pageFiles(true), viteSingleFile()] : [pageFiles(false)],
  // The game's page only: other pages in the project (one-shots in prototypes/)
  // are not scanned for packages.
  optimizeDeps: { entries: ['index.html'] },
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    emptyOutDir: true,
    // Vite's preload polyfill calls fetch(): the server's policy is connect-src 'none'.
    modulePreload: { polyfill: false },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
}));
