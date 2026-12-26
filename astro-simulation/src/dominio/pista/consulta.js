/* ===== Consultas à pista: distância até a linha, cor do piso, relevo e colisões. ===== */
import { girarPonto, girarRet } from './formas.js';
import { LADRILHOS } from './ladrilhos.js';
import { corMalha, distLinhaMalha, relevoMalha } from './malha.js';
import { LADRILHO, LARGURA_LINHA } from '../../nucleo/constantes.js';
import { limitar } from '../../nucleo/matematica.js';

function distSeg(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? limitar(((px - a[0]) * dx + (py - a[1]) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy);
}

export function distLinha(pista, x, y) {              // distância até a fita preta mais próxima
  const c0 = Math.floor(x / LADRILHO), r0 = Math.floor(y / LADRILHO);
  let m = 99;
  for (let c = c0 - 1; c <= c0 + 1; c++) for (let r = r0 - 1; r <= r0 + 1; r++) {
    const cel = pista.celulas[c + ',' + r];
    if (!cel) continue;
    const [lx, ly] = girarPonto(x - (c + 0.5) * LADRILHO, y - (r + 0.5) * LADRILHO, 4 - cel.rot);
    for (const l of LADRILHOS[cel.t].linhas)
      for (let i = 1; i < l.length; i++) m = Math.min(m, distSeg(lx, ly, l[i - 1], l[i]));
  }
  return pista.malha ? Math.min(m, distLinhaMalha(pista.malha, x, y)) : m;
}

export function corEm(pista, x, y) {
  const c = Math.floor(x / LADRILHO), r = Math.floor(y / LADRILHO);
  const cel = pista.celulas[c + ',' + r];
  if (!cel) return pista.malha ? corMalha(pista.malha, x, y) : 'branco';
  const def = LADRILHOS[cel.t];
  const [lx, ly] = girarPonto(x - (c + 0.5) * LADRILHO, y - (r + 0.5) * LADRILHO, 4 - cel.rot);
  for (const m of def.marcas || [])
    if (lx >= m.r[0] && lx <= m.r[0] + m.r[2] && ly >= m.r[1] && ly <= m.r[1] + m.r[3]) return m.c;
  const meia = LARGURA_LINHA / 2;
  for (const l of def.linhas)
    for (let i = 1; i < l.length; i++) {
      if (distSeg(lx, ly, l[i - 1], l[i]) > meia) continue;
      // no gap a fita termina reta, sem ponta arredondada
      if (def.semPonta && Math.abs(ly) < 4) continue;
      return 'preto';
    }
  return 'branco';
}

/* Relevo: altura do chão e inclinação (tangente) na direção (hx, hy). */
const alturaRampa = ang => LADRILHO * Math.tan(ang * Math.PI / 180);

export function relevoEm(pista, x, y, hx, hy) {
  const c = Math.floor(x / LADRILHO), r = Math.floor(y / LADRILHO);
  const cel = pista.celulas[c + ',' + r];
  const def = cel && LADRILHOS[cel.t];
  if (!def || (!def.alto && !def.rampa)) return pista.malha && !def ? relevoMalha(pista.malha, x, y, hx, hy) : { z: 0, tan: 0 };
  const H = alturaRampa(pista.angulo || 20);
  if (def.alto) return { z: H, tan: 0 };
  const [lx, ly] = girarPonto(x - (c + 0.5) * LADRILHO, y - (r + 0.5) * LADRILHO, 4 - cel.rot);
  const f = limitar((15 - ly) / 30, 0, 1);             // 0 na entrada do desenho, 1 na saída
  const [ex, ey] = girarPonto(0, -1, cel.rot);          // sentido da saída no mundo
  return { z: def.rampa > 0 ? H * f : H * (1 - f), tan: def.rampa * Math.tan((pista.angulo || 20) * Math.PI / 180) * (ex * hx + ey * hy) };
}

/* Altura (0 chão, 1 topo) no começo e no fim de cada ladrilho da rota. */
export function elevacaoPasso(p) {
  const def = LADRILHOS[p.t];
  if (def.alto) return [1, 1];
  if (!def.rampa) return [0, 0];
  const invertido = ((p.entrada - p.rot + 4) % 4) === 0;
  const par = def.rampa > 0 ? [0, 1] : [1, 0];
  return invertido ? par.reverse() : par;
}

export const retangulosDe = (pista, campo) => Object.entries(pista.celulas).flatMap(([k, cel]) => {
  const def = LADRILHOS[cel.t];
  if (!def[campo]) return [];
  const [c, r] = k.split(',').map(Number);
  const cx = (c + 0.5) * LADRILHO, cy = (r + 0.5) * LADRILHO;
  const lista = campo === 'obstaculo' ? [def.obstaculo] : campo === 'marcas' ? def.marcas.filter(m => m.c === 'vermelho').map(m => m.r) : def[campo];
  return lista.map(q => girarRet(q, cel.rot, cx, cy));
});

export function poligonoTocaRet(poli, r) {            // teorema do eixo separador (polígono convexo)
  const q = [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]];
  for (const P of [poli, q]) {
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], nx = b[1] - a[1], ny = a[0] - b[0];
      const proj = S => { const v = S.map(p => p[0] * nx + p[1] * ny); return [Math.min(...v), Math.max(...v)]; };
      const A = proj(poli), B = proj(q);
      if (A[1] < B[0] || B[1] < A[0]) return false;
    }
  }
  return true;
}

export function raioRet(ox, oy, dx, dy, r) {
  let t0 = 0, t1 = 400;
  for (const [o, d, a, b] of [[ox, dx, r[0], r[0] + r[2]], [oy, dy, r[1], r[1] + r[3]]]) {
    if (Math.abs(d) < 1e-9) { if (o < a || o > b) return 400; continue; }
    let u = (a - o) / d, v = (b - o) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 > t1) return 400;
  }
  return t0;
}
