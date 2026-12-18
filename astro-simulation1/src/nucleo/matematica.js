/* ===== Funções matemáticas e estatísticas gerais. ===== */

export const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

export const clonar = o => JSON.parse(JSON.stringify(o));

export const gauss = rand => { let u = 0; while (!u) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); };

export const mulberry32 = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const angDif = (a, b) => { let d = (a - b) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; };

export const Est = {
  media: a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0,
  desvio(a) { if (a.length < 2) return 0; const m = Est.media(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); },
  rms: a => a.length ? Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length) : 0,
  min: a => a.length ? Math.min(...a) : 0,
  max: a => a.length ? Math.max(...a) : 0,
  mediana(a) { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; },
};
