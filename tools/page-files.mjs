// Draws the page's own pictures and its manifest into assets/page/: node tools/page-files.mjs
// The icon is the game's shuttle, written here as SVG; the PNGs are that SVG through the checks' headless Chrome.
// icon.svg (browser tab) · icon-180.png (iPhone) · icon-192, icon-512.png, icon-maskable-512.png (manifest) · share.png
// (1200 x 630, a shared link) · manifest.webmanifest. vite.config.ts puts them beside the built page.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launch } from './check.mjs';

const OUT = fileURLToPath(new URL('../assets/page/', import.meta.url));
const INK = { room: '#0B0E1F', wallA: '#171C3A', wallB: '#242C5C', line: '#4A5590', rim: '#8E97C4', thread: '#35E0C8', craft: '#FFF4D6' };
const HIVE = [[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]];

const defs = `<defs>
  <radialGradient id="lamp" cx="50%" cy="78%" r="80%"><stop offset="0" stop-color="#6A4038"/><stop offset="0.45" stop-color="#2A1F3A"/><stop offset="1" stop-color="${INK.room}"/></radialGradient>
  <linearGradient id="ivory" x1="0" y1="-1" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.4" stop-color="${INK.craft}"/><stop offset="1" stop-color="#D9A762"/></linearGradient>
</defs>`;
/** The tube from above: six silk walls falling to a dark far end. */
function tube(cx, cy, r) {
  const at = (p, s) => `${(cx + p[0] * r * s).toFixed(1)},${(cy + p[1] * r * s).toFixed(1)}`;
  return HIVE.map((p, i) => { const q = HIVE[(i + 1) % 6]; return `<polygon points="${at(p, 1)} ${at(q, 1)} ${at(q, 0.2)} ${at(p, 0.2)}" fill="${i % 2 ? INK.wallB : INK.wallA}" stroke="${INK.line}" stroke-width="${r * 0.016}"/>`; }).join('\n')
    + `\n<polygon points="${HIVE.map(p => at(p, 0.2)).join(' ')}" fill="#05060D"/>\n<polygon points="${HIVE.map(p => at(p, 1)).join(' ')}" fill="none" stroke="${INK.rim}" stroke-width="${r * 0.05}" stroke-linejoin="round"/>`;
}
/** The weaver's shuttle, as src/look/look.ts draws it: L long, D deep, thread wound in its eye. */
function shuttle(cx, cy, L, D, turn) {
  const x = L / 2, y = D / 2, f = n => n.toFixed(1);
  const body = `M${f(-x)} 0C${f(-x * 0.72)} ${f(-y * 0.35)} ${f(-x * 0.56)} ${f(-y)} ${f(-x * 0.2)} ${f(-y)}L${f(x * 0.2)} ${f(-y)}C${f(x * 0.56)} ${f(-y)} ${f(x * 0.72)} ${f(-y * 0.35)} ${f(x)} 0C${f(x * 0.72)} ${f(y * 0.35)} ${f(x * 0.56)} ${f(y)} ${f(x * 0.2)} ${f(y)}L${f(-x * 0.2)} ${f(y)}C${f(-x * 0.56)} ${f(y)} ${f(-x * 0.72)} ${f(y * 0.35)} ${f(-x)} 0Z`;
  const wound = Array.from({ length: 7 }, (_, i) => { const px = (i - 3) / 7 * x * 0.86; return `<path d="M${f(px)} ${f(-y * 0.34)}V${f(y * 0.34)}" stroke="${INK.thread}" stroke-width="${f(x * 0.07)}" stroke-linecap="round"/>`; }).join('');
  return `<g transform="translate(${cx} ${cy}) rotate(${turn})"><path d="${body}" fill="none" stroke="#160E18" stroke-width="${f(D * 0.24)}" stroke-linejoin="round"/><path d="${body}" fill="url(#ivory)"/>
${[-1, 1].map(s => `<path d="M${f(s * x)} 0L${f(s * x * 0.7)} ${f(-y * 0.62)}Q${f(s * x * 0.6)} 0 ${f(s * x * 0.7)} ${f(y * 0.62)}Z" fill="#B98A4E"/>`).join('')}
<rect x="${f(-x * 0.46)}" y="${f(-y * 0.5)}" width="${f(x * 0.92)}" height="${f(y)}" rx="${f(y * 0.3)}" fill="#2A1B2C"/>${wound}</g>`;
}
/** k: how much of the square the drawing takes; a maskable icon may lose its outer tenth on each side. */
const icon = (k, round) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}
<rect width="512" height="512" rx="${round}" fill="url(#lamp)"/>
${tube(256, 256 - 14 * k, 226 * k)}
<path d="M${256 - 176 * k} ${256 + 148 * k}Q${256 - 250 * k} ${256 + 40 * k} ${256 - 190 * k} ${256 - 62 * k}" fill="none" stroke="${INK.thread}" stroke-width="${16 * k}" stroke-linecap="round"/>
${shuttle(256, 256 + 40 * k, 476 * k, 132 * k, -32)}
</svg>`;
const moth = (x, y, w, turn) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${w})" stroke-linejoin="round">${[-1, 1].map(s => `<g transform="scale(${s} 1)" fill="#B79CFF" stroke="#E2D8FF" stroke-width="0.03"><path d="M0.04 0.04C0.14 0.05 0.3 0.06 0.36 0.14C0.42 0.24 0.34 0.4 0.24 0.4C0.14 0.4 0.06 0.28 0.04 0.16Z"/><path d="M0.04 -0.12C0.14 -0.26 0.3 -0.38 0.41 -0.36C0.5 -0.34 0.49 -0.12 0.45 0C0.4 0.13 0.2 0.12 0.04 0.08Z"/></g>`).join('')}<ellipse cy="0.03" rx="0.095" ry="0.27" fill="#43386A" stroke="#B79CFF" stroke-width="0.03"/></g>`;
const share = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">${defs}<rect width="1200" height="630" fill="url(#lamp)"/>
${tube(880, 300, 255)}${moth(842, 205, 84, -18)}${moth(925, 190, 96, 14)}${moth(880, 275, 44, 0)}
<path d="M752.5 521.9L1007.5 521.9" stroke="${INK.thread}" stroke-width="15" stroke-linecap="round"/>${shuttle(880, 553, 230, 56, 0)}
<g font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"><g font-weight="900" font-size="122" letter-spacing="5" fill="#FFE3AE"><text x="70" y="262">HOLLOW</text><text x="70" y="384">LOOM</text></g>
<rect x="74" y="418" width="330" height="8" rx="4" fill="${INK.thread}"/><text x="72" y="486" font-size="36" font-weight="600" fill="#F4EFE2">Shoot the moths, or spare</text><text x="72" y="532" font-size="36" font-weight="600" fill="#F4EFE2">them for one big net.</text></g></svg>`;
const manifest = {
  name: 'Hollow Loom', short_name: 'Hollow Loom', description: 'An arcade score chase on the rim of a silk tube: shoot the moths, or spare them for one big net.',
  id: './', start_url: './', scope: './', lang: 'en', display: 'fullscreen', display_override: ['fullscreen', 'standalone'], background_color: INK.room, theme_color: INK.room, categories: ['games'],
  icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }, { src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
};

mkdirSync(OUT, { recursive: true });
const svg = icon(1, 96);
writeFileSync(OUT + 'icon.svg', svg.replace(/>\n\s*</g, '><') + '\n'); writeFileSync(OUT + 'manifest.webmanifest', JSON.stringify(manifest, null, 2) + '\n');
const browser = await launch('computer');
try {
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true }), send = (m, p) => browser.send(m, p, sessionId);
  await send('Page.enable'); const { frameTree } = await send('Page.getFrameTree');
  for (const [name, art, w, h] of [['icon-180', icon(0.94, 0), 180, 180], ['icon-192', svg, 192, 192], ['icon-512', svg, 512, 512], ['icon-maskable-512', icon(0.76, 0), 512, 512], ['share', share, 1200, 630]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }); await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    await send('Page.setDocumentContent', { frameId: frameTree.frame.id, html: `<style>html,body{margin:0;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style>${art}` });
    await new Promise(r => setTimeout(r, 120));
    writeFileSync(OUT + name + '.png', Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64')); console.log(`${name}.png ${w}x${h}`);
  }
} finally { await browser.close(); }
