/* ===== Reduz a malha para mostrar na tela: junta vértices vizinhos numa grade (agrupamento de vértices). ===== */
import { extensoes } from './orientacao.js';

/* m = { v, i, c }. Devolve { v, i, c } com no máximo `alvo` triângulos e `maxVert` vértices. */
export function simplificarMalha(m, alvo = 12000, maxVert = 50000) {
  const e = extensoes(m.v), maior = Math.max(...e.tam, 1e-6), nv = m.v.length / 3;
  let div = 160, melhor = null;
  for (let rodada = 0; rodada < 30; rodada++) {
    const lado = maior / div, K = Math.ceil(div) + 2, mapa = new Map(), id = new Int32Array(nv);
    const soma = [], cont = [], cor = [];
    for (let k = 0; k < nv; k++) {
      const chave = Math.floor((m.v[k * 3] - e.min[0]) / lado) + K * (Math.floor((m.v[k * 3 + 1] - e.min[1]) / lado) + K * Math.floor((m.v[k * 3 + 2] - e.min[2]) / lado));
      let g = mapa.get(chave);
      if (g === undefined) { g = cont.length; mapa.set(chave, g); soma.push(0, 0, 0); cor.push(0, 0, 0); cont.push(0); }
      id[k] = g; cont[g]++;
      for (let j = 0; j < 3; j++) { soma[g * 3 + j] += m.v[k * 3 + j]; if (m.c) cor[g * 3 + j] += m.c[k * 3 + j]; }
    }
    const tri = [];
    for (let t = 0; t < m.i.length; t += 3) { const a = id[m.i[t]], b = id[m.i[t + 1]], c = id[m.i[t + 2]]; if (a !== b && b !== c && a !== c) tri.push(a, b, c); }
    const nT = tri.length / 3;
    melhor = { soma, cont, cor, tri };
    if ((nT <= alvo && cont.length <= maxVert) || div < 4) break;
    div *= Math.max(0.5, Math.min(0.9, Math.sqrt(alvo / Math.max(nT, 1)) * 0.98));
  }
  // só os vértices que sobraram em algum triângulo
  const novo = new Int32Array(melhor.cont.length).fill(-1), v = [], c = [];
  const i = Uint32Array.from(melhor.tri, g => {
    if (novo[g] < 0) { novo[g] = v.length / 3; const n = melhor.cont[g]; v.push(melhor.soma[g * 3] / n, melhor.soma[g * 3 + 1] / n, melhor.soma[g * 3 + 2] / n); c.push(Math.round(melhor.cor[g * 3] / n), Math.round(melhor.cor[g * 3 + 1] / n), Math.round(melhor.cor[g * 3 + 2] / n)); }
    return novo[g];
  });
  return { v: Float32Array.from(v), i, c: m.c ? Uint8Array.from(c) : null };
}
