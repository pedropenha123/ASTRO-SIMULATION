/* ===== Malha 3D do carrinho -> corpo do robô (3D na tela) e contorno do chassi (colisões e tamanho). ===== */
import { MAX_TRIANGULOS, MAX_VERTICES, empacotarCorpo } from '../../dominio/robo/corpo.js';
import { cascoConvexo, simplificarConvexo } from '../../nucleo/contorno.js';
import { extensoes } from './orientacao.js';
import { acharRodas } from './rodas-na-malha.js';
import { simplificarMalha } from './simplificar.js';

export const LADO_MAX_ROBO_CM = 60;
const PONTOS_CONTORNO = 14;

/* contorno visto de cima: junta os pontos extremos de cada faixa fina e tira o casco convexo */
function contornoDe(v) {
  const e = extensoes(v), N = 400, kx = (N - 1) / Math.max(e.tam[0], 1e-6), ky = (N - 1) / Math.max(e.tam[1], 1e-6);
  const minY = new Float64Array(N).fill(Infinity), maxY = new Float64Array(N).fill(-Infinity), minX = new Float64Array(N).fill(Infinity), maxX = new Float64Array(N).fill(-Infinity);
  for (let k = 0; k < v.length; k += 3) {
    const x = v[k], y = v[k + 1], a = Math.floor((x - e.min[0]) * kx), b = Math.floor((y - e.min[1]) * ky);
    if (y < minY[a]) minY[a] = y; if (y > maxY[a]) maxY[a] = y; if (x < minX[b]) minX[b] = x; if (x > maxX[b]) maxX[b] = x;
  }
  const pts = [];
  for (let a = 0; a < N; a++) if (minY[a] !== Infinity) pts.push([e.min[0] + a / kx, minY[a]], [e.min[0] + a / kx, maxY[a]]);
  for (let b = 0; b < N; b++) if (minX[b] !== Infinity) pts.push([minX[b], e.min[1] + b / ky], [maxX[b], e.min[1] + b / ky]);
  return cascoConvexo(pts);
}

/* m = { v (cm, x direita, y frente, z cima), i, c }. opc = { nome, dx, dy } (deslocamento do corpo em cm). */
export function converterRobo(m, opc = {}) {
  const e = extensoes(m.v), [w, l, h] = e.tam;
  if (Math.max(w, l) > LADO_MAX_ROBO_CM) throw new Error('O robô medido tem ' + Math.round(w) + ' × ' + Math.round(l) + ' cm, e o máximo é ' + LADO_MAX_ROBO_CM + ' cm. Confira a unidade e a escala.');
  if (Math.max(w, l) < 3) throw new Error('O robô medido tem só ' + w.toFixed(1) + ' × ' + l.toFixed(1) + ' cm. Confira a unidade e a escala.');
  const cx = (e.min[0] + e.max[0]) / 2, cy = (e.min[1] + e.max[1]) / 2;
  const dx = opc.dx || 0, dy = opc.dy || 0;
  const centro = new Float32Array(m.v.length);
  for (let k = 0; k < m.v.length; k += 3) { centro[k] = m.v[k] - cx + dx; centro[k + 1] = m.v[k + 1] - cy + dy; centro[k + 2] = m.v[k + 2] - e.min[2]; }
  const casco = contornoDe(centro), pegada = simplificarConvexo(casco, PONTOS_CONTORNO).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
  const s = simplificarMalha({ v: centro, i: m.i, c: m.c }, Math.min(MAX_TRIANGULOS, 12000), MAX_VERTICES);
  const avisos = [];
  if (!m.c) avisos.push('O arquivo não tem cor. O corpo aparece em cinza.');
  if (m.avisos) avisos.push(...m.avisos);
  const perda = 1 - area(pegada) / (area(casco) || 1);
  if (perda > 0.03) avisos.push('Simplificar o contorno em ' + PONTOS_CONTORNO + ' pontos tirou ' + Math.round(perda * 100) + '% da área vista de cima.');
  return {
    corpo: empacotarCorpo(s, { nome: opc.nome, largura: w, comprimento: l, altura: h }), pegada, malha: s,
    rodas: opc.procurarRodas === false ? null : acharRodas(m.i.length / 3 <= 400000 ? centro : s.v, m.i.length / 3 <= 400000 ? m.i : s.i),
    medidas: { largura: w, comprimento: l, altura: h, triangulos: m.i.length / 3, triangulosMostrados: s.i.length / 3, areaCm2: area(casco) },
    avisos,
  };
}

/* Põe o corpo no robô. Com `comoChassi`, o contorno também vira o chassi (é ele que o simulador usa nas colisões). */
export function aplicarCorpo(robo, resultado, { comoChassi = true } = {}) {
  robo.corpo = resultado.corpo;
  if (comoChassi) robo.chassi.pontos = resultado.pegada.map(q => q.slice());
  return robo;
}
