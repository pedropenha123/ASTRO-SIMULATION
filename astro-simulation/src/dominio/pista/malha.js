/* ===== Mapa da pista importada: cores e alturas em grade, guardados em texto e lidos pelo simulador. ===== */
import { comprimirRLE, deBase64, descomprimirRLE, paraBase64 } from '../../nucleo/bytes.js';
import { limitar } from '../../nucleo/matematica.js';

const NOMES_COR = ['branco', 'preto', 'verde', 'vermelho'];
export const LADO_MAX_CM = 420;

/* m = { res, nx, ny, cor (RLE em Base64), zres, zx, zy, z (Int16 em décimos de cm, Base64), origem } */
export function empacotarMalha({ res, nx, ny, cor, zres, zx, zy, z, origem }) {
  return { res, nx, ny, cor: paraBase64(comprimirRLE(cor)), zres, zx, zy, z: paraBase64(new Uint8Array(z.buffer, z.byteOffset, z.byteLength)), origem: String(origem || '').slice(0, 40) };
}

const cache = new WeakMap();

/* Lê o mapa empacotado (e guarda o resultado): { res, nx, ny, cor: Uint8Array, zres, zx, zy, z: Int16Array } */
export function lerMalhaPista(m) {
  let d = cache.get(m);
  if (!d) {
    const zb = deBase64(m.z), z = new Int16Array(m.zx * m.zy);
    new Uint8Array(z.buffer).set(zb.subarray(0, z.byteLength));
    d = { res: m.res, nx: m.nx, ny: m.ny, cor: descomprimirRLE(deBase64(m.cor), m.nx * m.ny), zres: m.zres, zx: m.zx, zy: m.zy, z };
    cache.set(m, d);
  }
  return d;
}

const num = (x, d, a, b) => Number.isFinite(+x) ? limitar(+x, a, b) : d;

/* Confere um mapa vindo de arquivo. Devolve o mapa limpo ou null se estiver inconsistente. */
export function saneMalhaPista(s) {
  if (!s || typeof s !== 'object' || typeof s.cor !== 'string' || typeof s.z !== 'string') return null;
  const res = num(s.res, 1, 0.25, 4), zres = num(s.zres, 2, 0.5, 10);
  const nx = Math.round(num(s.nx, 0, 0, 2000)), ny = Math.round(num(s.ny, 0, 0, 2000)), zx = Math.round(num(s.zx, 0, 0, 1000)), zy = Math.round(num(s.zy, 0, 0, 1000));
  if (!nx || !ny || !zx || !zy || nx * ny > 2000000 || zx * zy > 500000) return null;
  try {
    const out = { res, nx, ny, cor: s.cor, zres, zx, zy, z: s.z, origem: typeof s.origem === 'string' ? s.origem.slice(0, 40) : '' };
    const d = lerMalhaPista(out);
    if (deBase64(s.z).length < d.z.byteLength) return null;
    return out;
  } catch { return null; }
}

export const corMalha = (m, x, y) => {
  const d = lerMalhaPista(m), i = Math.floor(x / d.res), j = Math.floor(y / d.res);
  return i < 0 || j < 0 || i >= d.nx || j >= d.ny ? 'branco' : NOMES_COR[d.cor[j * d.nx + i]] || 'branco';
};

/* altura do chão (cm), interpolada entre os pontos da grade de relevo */
export function alturaMalha(m, x, y) {
  const d = lerMalhaPista(m);
  const gx = limitar(x / d.zres - 0.5, 0, d.zx - 1), gy = limitar(y / d.zres - 0.5, 0, d.zy - 1);
  const i = Math.min(d.zx - 2, Math.floor(gx)), j = Math.min(d.zy - 2, Math.floor(gy));
  if (i < 0 || j < 0) return d.z[Math.max(0, Math.round(gy)) * d.zx + Math.max(0, Math.round(gx))] / 10;
  const fx = gx - i, fy = gy - j, a = d.z[j * d.zx + i], b = d.z[j * d.zx + i + 1], c = d.z[(j + 1) * d.zx + i], e = d.z[(j + 1) * d.zx + i + 1];
  return ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy) / 10;
}

/* altura e inclinação (tangente) na direção (hx, hy) */
export function relevoMalha(m, x, y, hx, hy) {
  const d = 1.5;
  return { z: Math.max(0, alturaMalha(m, x, y)), tan: (alturaMalha(m, x + hx * d, y + hy * d) - alturaMalha(m, x - hx * d, y - hy * d)) / (2 * d) };
}

/* distância (cm) até a fita preta mais próxima, até 12 cm; 99 se não houver */
export function distLinhaMalha(m, x, y) {
  const d = lerMalhaPista(m), R = Math.ceil(12 / d.res), ci = Math.floor(x / d.res), cj = Math.floor(y / d.res);
  let melhor = 99;
  for (let j = Math.max(0, cj - R); j <= Math.min(d.ny - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(d.nx - 1, ci + R); i++) {
    if (d.cor[j * d.nx + i] !== 1) continue;
    const q = Math.hypot((i + 0.5) * d.res - x, (j + 0.5) * d.res - y);
    if (q < melhor) melhor = q;
  }
  return melhor;
}
