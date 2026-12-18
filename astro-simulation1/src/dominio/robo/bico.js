/* ===== Bico do robô: perfil lateral, chanfros e malha para a vista 3D. ===== */
import { dec, noRobo } from './formas.js';
import { zBase } from './pecas.js';
import { limitar } from '../../nucleo/matematica.js';
import { areaPoli, triangular } from '../../nucleo/poligonos.js';

/* chassi com bico: reto, chanfrado, pontudo ou redondo; t = quanto o bico avança */
export function formaBico(tipo, w, y0, y1, t) {
  const m = w / 2;
  t = limitar(t, 0.4, Math.min(tipo === 'chanfrado' ? m - 0.5 : 20, y1 - y0 - 1));
  const lado = dec(y1 - t);
  const frente = tipo === 'chanfrado' ? [[-m, lado], [dec(-m + t), y1], [dec(m - t), y1], [m, lado]]
    : tipo === 'pontudo' ? [[-m, lado], [0, y1], [m, lado]]
    : tipo === 'redondo' ? Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 - i / 12); return [dec(m * Math.cos(a)), dec(lado + t * Math.sin(a))]; })
    : [[-m, y1], [m, y1]];
  return [[-m, y0], ...frente, [m, y0]];
}

/* corta (chanfro) ou arredonda o canto i de um polígono */
export function cortarCanto(pts, i, t, redondo) {
  const n = pts.length, v = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
  const rumo = q => {
    const d = Math.hypot(q[0] - v[0], q[1] - v[1]);
    const c = Math.min(t, d * 0.48);
    return d ? [v[0] + (q[0] - v[0]) / d * c, v[1] + (q[1] - v[1]) / d * c] : v.slice();
  };
  const p1 = rumo(a), p2 = rumo(b);
  const novos = redondo ? Array.from({ length: 7 }, (_, k) => {
    const u = k / 6;
    return [0, 1].map(e => (1 - u) * (1 - u) * p1[e] + 2 * u * (1 - u) * v[e] + u * u * p2[e]);
  }) : [p1, p2];
  return [...pts.slice(0, i), ...novos.map(q => q.map(dec)), ...pts.slice(i + 1)];
}

/* Bico visto de lado: pontos [u, v]. u vai para a frente a partir do centro, v é a altura sobre a base.
   Sem perfil guardado, o perfil vem do "chanfro de baixo": a face de baixo sobe até a frente. */
export function perfilBico(p) {
  if (Array.isArray(p.perfil) && p.perfil.length >= 3) return p.perfil;
  const m = p.l / 2, c = limitar(p.chanfro, 0, p.h);
  return [[-m, 0], [m, c], [m, p.h], [-m, p.h]];
}

export function aplicarPerfil(p, per) {      // guarda o perfil, recentra a peça e atualiza comprimento e altura
  const us = per.map(q => q[0]), vs = per.map(q => q[1]);
  const mid = (Math.min(...us) + Math.max(...us)) / 2, c = noRobo(p, 0, mid);
  p.x = dec(c[0]); p.y = dec(c[1]);
  p.perfil = per.map(([u, v]) => [dec(u - mid), dec(Math.max(0, v))]);
  p.l = Math.max(0.8, dec(Math.max(...us) - Math.min(...us)));
  p.h = Math.max(0.4, dec(Math.max(...vs)));
}

export function bicoCunha(p) { p.chanfro = +(p.h * 0.85).toFixed(2); delete p.perfil; }

export function bicoEsqui(p, graus = 35) {
  const m = p.l / 2, s = Math.min(p.l * 0.95, p.h / Math.tan(graus * Math.PI / 180));
  aplicarPerfil(p, [[-m, 0], [m, 0], [m - s, p.h], [-m, p.h]]);
}

export function bicoEspelhar(p) { aplicarPerfil(p, perfilBico(p).map(([u, v]) => [-u, v]).reverse()); }

export function definirBico(p, campo, valor) {     // muda profundidade ou altura sem perder o formato
  if (!p.perfil) { p[campo === 'u' ? 'l' : 'h'] = valor; return; }
  const k = valor / (campo === 'u' ? p.l : p.h);
  aplicarPerfil(p, p.perfil.map(([u, v]) => campo === 'u' ? [u * k, v] : [u, v * k]));
}

/* Triângulos do bico (extrusão do perfil, afunilando da base para a ponta), para o 3D e o STL. */
export function malhaBico(robo, p) {
  const per = perfilBico(p).map(q => q.slice());
  if (areaPoli(per) < 0) per.reverse();
  const z0 = zBase(robo, p), larg = u => p.w + (p.ponta - p.w) * limitar((u + p.l / 2) / (p.l || 1), 0, 1);
  const V = (q, lado) => { const r = noRobo(p, lado * larg(q[0]) / 2, q[0]); return [r[0], r[1], z0 + q[1]]; };
  const tris = [], arestas = [];
  for (const [a, b, c] of triangular(per).tri) for (const lado of [-1, 1]) tris.push([V(a, lado), V(b, lado), V(c, lado)]);
  per.forEach((a, i) => {
    const b = per[(i + 1) % per.length];
    tris.push([V(a, -1), V(a, 1), V(b, 1)], [V(a, -1), V(b, 1), V(b, -1)]);
    for (const lado of [-1, 1]) arestas.push([V(a, lado), V(b, lado)]);
    arestas.push([V(a, -1), V(a, 1)]);
  });
  const todos = tris.flat(), cx = [0, 1, 2].map(k => todos.reduce((s, q) => s + q[k], 0) / todos.length);
  const orientados = tris.map(([a, b, c]) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const m = [0, 1, 2].map(k => (a[k] + b[k] + c[k]) / 3 - cx[k]);
    return n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0 ? [a, c, b] : [a, b, c];
  });
  return { tris: orientados, arestas };
}
