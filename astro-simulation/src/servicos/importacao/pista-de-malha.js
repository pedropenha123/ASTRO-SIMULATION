/* ===== Malha 3D da pista -> pista do simulador: mapa de cores, relevo e obstáculos. ===== */
import { LADO_MAX_CM, empacotarMalha } from '../../dominio/pista/malha.js';
import { LADRILHO } from '../../nucleo/constantes.js';

const RES = 1, ZRES = 2;          // cm por célula: cor e obstáculos a 1 cm, relevo a 2 cm
export const DEGRAU_PADRAO = 2.5;       // diferença de altura entre células vizinhas (cm) a partir da qual vira parede
export const PRETO_PADRAO = 0.3;        // brilho abaixo do qual a cor vira "preto"

/* Etapa pesada: põe cada triângulo na grade (vendo a pista de cima) e guarda a altura e a cor mais altas de cada célula.
   m = { v (cm, x direita, y frente, z cima), i, c, uv, textura: { w, h, data } } */
export function rasterizar(m, opc = {}) {
  const { v, i: idx } = m;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let k = 0; k < v.length; k += 3) { if (v[k] < x0) x0 = v[k]; if (v[k] > x1) x1 = v[k]; if (v[k + 1] < y0) y0 = v[k + 1]; if (v[k + 1] > y1) y1 = v[k + 1]; }
  const W = x1 - x0, H = y1 - y0;
  if (W < 30 || H < 30) throw new Error('A pista medida tem só ' + Math.round(W) + ' × ' + Math.round(H) + ' cm. Confira a unidade e o eixo de cima.');
  if (W > LADO_MAX_CM || H > LADO_MAX_CM) throw new Error('A pista medida tem ' + Math.round(W) + ' × ' + Math.round(H) + ' cm e o máximo é ' + LADO_MAX_CM + ' cm. Confira a unidade e o eixo de cima.');
  const cols = Math.max(2, Math.ceil(W / LADRILHO - 1e-6)), rows = Math.max(2, Math.ceil(H / LADRILHO - 1e-6));
  const nx = cols * LADRILHO / RES, ny = rows * LADRILHO / RES, N = nx * ny;
  const zt = new Float32Array(N).fill(-Infinity), rgb = new Uint8Array(N * 3).fill(255);
  const tex = m.uv && m.textura ? m.textura : null, cv = m.c;
  const X = k => v[k * 3] - x0, Y = k => y1 - v[k * 3 + 1], Z = k => v[k * 3 + 2];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), cx = X(c), cy = Y(c);
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-9) continue;
    const i0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) / RES)), i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx) / RES));
    const j0 = Math.max(0, Math.floor(Math.min(ay, by, cy) / RES)), j1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy) / RES));
    const az = Z(a), bz = Z(b), cz = Z(c);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = (i + 0.5) * RES, py = (j + 0.5) * RES;
      const w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w2 = 1 - w0 - w1;
      if (w0 < -1e-6 || w1 < -1e-6 || w2 < -1e-6) continue;
      const z = w0 * az + w1 * bz + w2 * cz, p = j * nx + i;
      if (z <= zt[p]) continue;
      zt[p] = z;
      if (tex && !Number.isNaN(m.uv[a * 2])) {
        const u = w0 * m.uv[a * 2] + w1 * m.uv[b * 2] + w2 * m.uv[c * 2], w = w0 * m.uv[a * 2 + 1] + w1 * m.uv[b * 2 + 1] + w2 * m.uv[c * 2 + 1];
        const tx = Math.min(tex.w - 1, Math.max(0, Math.floor((u - Math.floor(u)) * tex.w))), ty = Math.min(tex.h - 1, Math.max(0, Math.floor((w - Math.floor(w)) * tex.h))), q = (ty * tex.w + tx) * 4;
        rgb[p * 3] = tex.data[q]; rgb[p * 3 + 1] = tex.data[q + 1]; rgb[p * 3 + 2] = tex.data[q + 2];
      } else if (cv) for (let k = 0; k < 3; k++) rgb[p * 3 + k] = Math.round(w0 * cv[a * 3 + k] + w1 * cv[b * 3 + k] + w2 * cv[c * 3 + k]);
      else rgb[p * 3] = rgb[p * 3 + 1] = rgb[p * 3 + 2] = 255;
    }
  }
  // buracos do scanner: copia dos vizinhos, até 8 cm
  let furos = 0;
  for (let k = 0; k < N; k++) if (zt[k] === -Infinity) furos++;
  const coberto0 = N - furos;
  if (coberto0 < N * 0.05) throw new Error('A malha cobre menos de 5% da área medida. Confira o eixo de cima e a unidade.');
  for (let pass = 0; pass < 8 && furos > 0; pass++) {
    const zc = zt.slice(), rc = rgb.slice();
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const p = j * nx + i;
      if (zc[p] !== -Infinity) continue;
      let s = 0, n = 0, r = 0, g = 0, b = 0;
      for (const q of [i > 0 ? p - 1 : -1, i < nx - 1 ? p + 1 : -1, j > 0 ? p - nx : -1, j < ny - 1 ? p + nx : -1]) if (q >= 0 && zc[q] !== -Infinity) { s += zc[q]; n++; r += rc[q * 3]; g += rc[q * 3 + 1]; b += rc[q * 3 + 2]; }
      if (n) { zt[p] = s / n; rgb[p * 3] = r / n; rgb[p * 3 + 1] = g / n; rgb[p * 3 + 2] = b / n; furos--; }
    }
  }
  // nível do chão: a altura mais comum
  let zmin = Infinity, zmax = -Infinity;
  for (let k = 0; k < N; k++) if (zt[k] !== -Infinity) { if (zt[k] < zmin) zmin = zt[k]; if (zt[k] > zmax) zmax = zt[k]; }
  const BIN = 0.25, nb = Math.max(1, Math.ceil((zmax - zmin) / BIN) + 1), hist = new Uint32Array(nb);
  for (let k = 0; k < N; k++) if (zt[k] !== -Infinity) hist[Math.floor((zt[k] - zmin) / BIN)]++;
  let mb = 0;
  for (let b = 1; b < nb; b++) if (hist[b] > hist[mb]) mb = b;
  const centro = zmin + (mb + 0.5) * BIN;
  let soma = 0, cont = 0;
  for (let k = 0; k < N; k++) if (zt[k] !== -Infinity && Math.abs(zt[k] - centro) <= 0.6) { soma += zt[k]; cont++; }
  const chao = cont ? soma / cont : centro;
  const h = new Float32Array(N);
  for (let k = 0; k < N; k++) h[k] = zt[k] === -Infinity ? 0 : Math.max(-3, zt[k] - chao);
  const avisos = [];
  if (!tex && !cv) avisos.push('O arquivo não tem cor. A pista fica toda branca e só o relevo e as paredes valem.');
  if (furos > 0) avisos.push('Ainda há ' + furos + ' células sem dados (buracos grandes no escaneamento). Elas ficam no nível do chão.');
  return { cols, rows, nx, ny, h, rgb, chao, larguraCm: W, alturaCm: H, comCor: !!(tex || cv), altMax: Math.max(0, zmax - chao), avisos, nome: opc.nome || '' };
}

export function classificarCor(r, g, b, limiarPreto = PRETO_PADRAO) {
  const M = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, s = M ? (M - mn) / M : 0;
  if (M < limiarPreto) return 1;
  let hue = 0;
  const d = M - mn;
  if (d > 1e-9) {
    const rr = r / 255, gg = g / 255, bb = b / 255;
    hue = M === rr ? ((gg - bb) / d) % 6 : M === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4;
    hue = (hue * 60 + 360) % 360;
  }
  if (s > 0.3 && hue >= 75 && hue <= 170) return 2;
  if (s > 0.5 && (hue < 20 || hue > 335) && M >= 0.3) return 3;
  return 0;
}

/* agrupa células marcadas em retângulos, linha por linha */
function retangulos(marca, nx, ny) {
  const out = [];
  let ativas = new Map();
  for (let j = 0; j <= ny; j++) {
    const prox = new Map();
    if (j < ny) for (let i = 0; i < nx;) {
      if (!marca[j * nx + i]) { i++; continue; }
      let e = i; while (e + 1 < nx && marca[j * nx + e + 1]) e++;
      const chave = i + ':' + e, r = ativas.get(chave);
      if (r) { r.j1 = j; prox.set(chave, r); ativas.delete(chave); } else { const n = { i0: i, i1: e, j0: j, j1: j }; out.push(n); prox.set(chave, n); }
      i = e + 1;
    }
    ativas = prox;
  }
  return out;
}

function componentes(marca, nx, ny, minimo) {
  const vis = new Uint8Array(marca.length), fila = [];
  for (let s = 0; s < marca.length; s++) {
    if (!marca[s] || vis[s]) continue;
    const comp = [s]; vis[s] = 1; fila.length = 0; fila.push(s);
    while (fila.length) {
      const p = fila.pop(), i = p % nx, j = (p - i) / nx;
      for (const q of [i > 0 ? p - 1 : -1, i < nx - 1 ? p + 1 : -1, j > 0 ? p - nx : -1, j < ny - 1 ? p + nx : -1]) if (q >= 0 && marca[q] && !vis[q]) { vis[q] = 1; comp.push(q); fila.push(q); }
    }
    if (comp.length < minimo) for (const p of comp) marca[p] = 0;
  }
}

/* Etapa leve: com a grade já pronta, aplica o limiar do preto e do degrau e monta a pista.
   opc = { limiarPreto, degrau, partida: { x, y, graus }, paredes, nome } */
export function montarPista(r, opc = {}) {
  const { nx, ny, cols, rows, h, rgb } = r, N = nx * ny;
  const degrau = opc.degrau || DEGRAU_PADRAO, limiar = opc.limiarPreto === undefined ? PRETO_PADRAO : opc.limiarPreto;
  const avisos = r.avisos.slice();
  // paredes: a célula mais alta de cada par vizinho com degrau grande
  let marca = new Uint8Array(N);
  const par = (a, b) => { const d = h[a] - h[b]; if (d > degrau * RES && h[a] > 1.5) marca[a] = 1; else if (-d > degrau * RES && h[b] > 1.5) marca[b] = 1; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * nx + i; if (i < nx - 1) par(p, p + 1); if (j < ny - 1) par(p, p + nx); }
  componentes(marca, nx, ny, 3);
  let lado = RES, rects = retangulos(marca, nx, ny);
  if (rects.length > 400) {
    const g = 2, nx2 = Math.ceil(nx / g), ny2 = Math.ceil(ny / g), m2 = new Uint8Array(nx2 * ny2);
    for (let p = 0; p < N; p++) if (marca[p]) m2[Math.floor(p / nx / g) * nx2 + Math.floor((p % nx) / g)] = 1;
    rects = retangulos(m2, nx2, ny2); lado = RES * g;
    avisos.push('Havia obstáculos demais. Juntei em blocos de ' + lado + ' cm.');
    if (rects.length > 400) { rects.sort((a, b) => (b.i1 - b.i0 + 1) * (b.j1 - b.j0 + 1) - (a.i1 - a.i0 + 1) * (a.j1 - a.j0 + 1)); rects.length = 400; avisos.push('Mantive só os 400 maiores obstáculos.'); }
  }
  const obstaculos = rects.map(q => ({ x: q.i0 * lado, y: q.j0 * lado, w: (q.i1 - q.i0 + 1) * lado, h: (q.j1 - q.j0 + 1) * lado }));
  // cores
  const cor = new Uint8Array(N), cont = [0, 0, 0, 0];
  for (let p = 0; p < N; p++) { cor[p] = marca[p] ? 0 : classificarCor(rgb[p * 3], rgb[p * 3 + 1], rgb[p * 3 + 2], limiar); cont[cor[p]]++; }
  // relevo: sem as paredes (preenchidas com a altura dos vizinhos) e numa grade de 2 cm
  const hr = new Float32Array(h), falta = new Uint8Array(N);
  for (let p = 0; p < N; p++) if (marca[p]) falta[p] = 1;
  for (let p = 0; p < N; p++) if (marca[p]) { const i = p % nx, j = (p - i) / nx; for (const q of [i > 0 ? p - 1 : -1, i < nx - 1 ? p + 1 : -1, j > 0 ? p - nx : -1, j < ny - 1 ? p + nx : -1]) if (q >= 0) falta[q] = 1; }
  let restam = 0;
  for (let p = 0; p < N; p++) if (falta[p]) restam++;
  for (let pass = 0; pass < 60 && restam > 0 && restam < N; pass++) {
    const copia = hr.slice(), fc = falta.slice();
    for (let p = 0; p < N; p++) {
      if (!fc[p]) continue;
      const i = p % nx, j = (p - i) / nx; let s = 0, n = 0;
      for (const q of [i > 0 ? p - 1 : -1, i < nx - 1 ? p + 1 : -1, j > 0 ? p - nx : -1, j < ny - 1 ? p + nx : -1]) if (q >= 0 && !fc[q]) { s += copia[q]; n++; }
      if (n) { hr[p] = s / n; falta[p] = 0; restam--; }
    }
  }
  for (let p = 0; p < N; p++) if (falta[p]) hr[p] = 0;
  const f = Math.round(ZRES / RES), zx = nx / f, zy = ny / f, zg = new Float32Array(zx * zy);
  for (let j = 0; j < zy; j++) for (let i = 0; i < zx; i++) { let s = 0; for (let b = 0; b < f; b++) for (let a = 0; a < f; a++) s += hr[(j * f + b) * nx + i * f + a]; zg[j * zx + i] = s / (f * f); }
  const z = new Int16Array(zx * zy);
  for (let j = 0; j < zy; j++) for (let i = 0; i < zx; i++) {
    let s = 0, n = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < zx && jj < zy) { s += zg[jj * zx + ii]; n++; } }
    z[j * zx + i] = Math.round(Math.max(-300, Math.min(300, s / n * 10)));
  }
  const W = cols * LADRILHO, Hh = rows * LADRILHO;
  const partida = opc.partida || { x: Math.min(15, W / 4), y: Hh / 2, graus: 90 };
  const nome = String(opc.nome || r.nome || 'Pista escaneada').slice(0, 30);
  const pista = {
    nome, cols, rows, angulo: 20, celulas: {},
    cenario: { partida: { x: partida.x, y: partida.y, graus: partida.graus }, paredes: opc.paredes !== false, obstaculos, vitimas: [], zona: null },
    malha: empacotarMalha({ res: RES, nx, ny, cor, zres: ZRES, zx, zy, z, origem: nome }),
  };
  const total = N || 1;
  return { pista, avisos, resumo: { larguraCm: r.larguraCm, alturaCm: r.alturaCm, cols, rows, preto: cont[1] / total, verde: cont[2] / total, vermelho: cont[3] / total, obstaculos: obstaculos.length, alturaMax: r.altMax, comCor: r.comCor, celulasParede: marca.reduce((s, q) => s + q, 0) } };
}

export function converterPista(m, opc = {}) { return montarPista(rasterizar(m, opc), opc); }
