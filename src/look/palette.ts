// The colours, and the small sums the picture shares.
export const INK = { room: '#0B0E1F', wallA: '#171C3A', wallB: '#1C2245', line: '#3A4470', notch: '#C9B98A', thread: '#35E0C8', rim: '#8E97C4',
  shot: '#FFE7A8', craft: '#FFF4D6', spit: '#FF3FA4', amber: '#FFB347', text: '#F4EFE2', paper: '#120F22', dim: '#B9B6C4',
  weave: ['#2C3365', '#30386C', '#343C73'] };
export const TAU = Math.PI * 2;
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, k: number) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
export const alpha = (h: string, a: number) => { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
export const noise = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }; // fixed, for texture only
export const ease = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
