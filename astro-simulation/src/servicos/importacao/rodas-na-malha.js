/* ===== Procura rodas (e uma roda boba) na malha do carrinho olhando a silhueta de lado. =====
   Uma roda que toca o chão aparece, vista de lado, como um arco embaixo da silhueta. O programa procura
   esse arco em cada metade do robô e mede a largura da roda pelos vértices do aro.
   Só acha rodas em forma de disco. Esteiras, sensores e motores não são reconhecidos. */
import { peca } from '../../dominio/robo/pecas.js';

const CELULA = 0.1;                    // cm
const R_MIN = 1.0, R_MAX = 7.5;        // raio da roda, em cm
const TOL_ARCO = 0.2;                  // quanto a borda de baixo pode se afastar do arco, em cm
const MAX_RODAS_POR_LADO = 3;

/* Pinta num quadriculado (y, z) tudo o que a metade `sinal` do robô ocupa vista de lado. */
function silhueta(v, idx, sinal, y0, nCols, nRows) {
  const ocup = new Uint8Array(nCols * nRows);
  const marca = (c, r) => { if (c >= 0 && c < nCols && r >= 0 && r < nRows) ocup[r * nCols + c] = 1; };
  const linha = (ay, az, by, bz) => {
    const n = Math.ceil(Math.max(Math.abs(by - ay), Math.abs(bz - az))) * 2 + 1;
    for (let s = 0; s <= n; s++) marca(Math.floor(ay + (by - ay) * s / n), Math.floor(az + (bz - az) * s / n));
  };
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    if (sinal * (v[a] + v[b] + v[c]) / 3 <= 0.15) continue;
    const ay = (v[a + 1] - y0) / CELULA, az = v[a + 2] / CELULA, by = (v[b + 1] - y0) / CELULA, bz = v[b + 2] / CELULA, cy = (v[c + 1] - y0) / CELULA, cz = v[c + 2] / CELULA;
    linha(ay, az, by, bz); linha(by, bz, cy, cz); linha(cy, cz, ay, az);
    const den = (by - ay) * (cz - az) - (cy - ay) * (bz - az);
    if (Math.abs(den) < 1e-9) continue;
    const c0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), c1 = Math.min(nCols - 1, Math.floor(Math.max(ay, by, cy)));
    const r0 = Math.max(0, Math.floor(Math.min(az, bz, cz))), r1 = Math.min(nRows - 1, Math.floor(Math.max(az, bz, cz)));
    for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) {
      const py = q + 0.5 - ay, pz = r + 0.5 - az;
      const u = (py * (cz - az) - (cy - ay) * pz) / den, w = ((by - ay) * pz - py * (bz - az)) / den;
      if (u >= -1e-9 && w >= -1e-9 && u + w <= 1 + 1e-9) ocup[r * nCols + q] = 1;
    }
  }
  return ocup;
}

/* Candidatos: círculos que encostam no chão e cuja borda de baixo acompanha a silhueta. */
function candidatos(ocup, nCols, nRows, y0) {
  const baixo = new Float32Array(nCols).fill(Infinity);
  for (let q = 0; q < nCols; q++) for (let r = 0; r < nRows; r++) if (ocup[r * nCols + q]) { baixo[q] = r * CELULA; break; }
  const achados = [];
  for (let q = 0; q < nCols; q++) {
    const off = baixo[q];
    if (!(off <= 0.8)) continue;
    for (let r = R_MIN; r <= R_MAX + 1e-9; r += 0.1) {
      const k = Math.floor(0.85 * r / CELULA);
      if (q - k < 0 || q + k >= nCols) continue;
      let ruim = 0, soma = 0, n = 0;
      for (let d = -k; d <= k; d++) {
        // a coluna da grade vê o ponto do arco mais perto do centro, meia célula antes do meio dela
        const dy = Math.max(0, Math.abs(d) * CELULA - CELULA / 2), arco = r - Math.sqrt(Math.max(0, r * r - dy * dy)), e = Math.abs(baixo[q + d] - off - arco);
        if (!(e <= TOL_ARCO)) ruim++;
        soma += Math.min(e, 1); n++;
      }
      const fracao = 1 - ruim / n, media = soma / n;
      if (fracao < 0.93 || media > 0.12) continue;
      // por dentro tem que ser sólido: um fio curvado não é roda
      let cheios = 0, total = 0;
      for (const f of [0.3, 0.6, 0.85]) for (let a = 0; a < 360; a += 30) {
        const cq = Math.round(q + f * r * Math.cos(a * Math.PI / 180) / CELULA), cr = Math.round((off + CELULA / 2 + r + f * r * Math.sin(a * Math.PI / 180)) / CELULA);
        total++; if (cq >= 0 && cq < nCols && cr >= 0 && cr < nRows && ocup[cr * nCols + cq]) cheios++;
      }
      if (cheios / total < 0.9) continue;
      achados.push({ y: y0 + q * CELULA + CELULA / 2, r, cz: off + CELULA / 2 + r, fracao, media, ponto: fracao - 4 * media });
    }
  }
  achados.sort((a, b) => b.ponto - a.ponto || b.r - a.r);
  const fica = [];
  for (const c of achados) if (!fica.some(f => Math.abs(f.y - c.y) < Math.max(f.r, c.r))) { fica.push(c); if (fica.length >= MAX_RODAS_POR_LADO) break; }
  return fica;
}

/* Largura: os vértices do aro de baixo são da roda e de mais nada. */
function larguraDaRoda(v, sinal, c) {
  let min = Infinity, max = -Infinity, n = 0;
  for (let k = 0; k < v.length; k += 3) {
    const x = sinal * v[k];
    if (x <= 0.15) continue;
    const dy = v[k + 1] - c.y, dz = v[k + 2] - c.cz;
    if (dz > 0.3 || Math.abs(Math.hypot(dy, dz) - c.r) > 0.35) continue;
    if (x < min) min = x; if (x > max) max = x; n++;
  }
  return n >= 6 ? { dentro: min, fora: max } : null;
}

/* v: Float32Array em cm (x direita, y frente, z cima, centrado, z mínimo 0); idx: índices dos triângulos.
   Devolve { rodas: [{ lado, x, y, diametro, largura, confianca }], bobas: [{ y, diametro }], avisos } */
export function acharRodas(v, idx) {
  let minY = Infinity, maxY = -Infinity, maxZ = 0;
  for (let k = 0; k < v.length; k += 3) { if (v[k + 1] < minY) minY = v[k + 1]; if (v[k + 1] > maxY) maxY = v[k + 1]; if (v[k + 2] > maxZ) maxZ = v[k + 2]; }
  const y0 = minY - CELULA, nCols = Math.ceil((maxY - minY) / CELULA) + 3, nRows = Math.ceil(maxZ / CELULA) + 3;
  const rodas = [], bobas = [], avisos = [];
  let semAro = 0;
  for (const sinal of [-1, 1]) {
    const ocup = silhueta(v, idx, sinal, y0, nCols, nRows);
    for (const c of candidatos(ocup, nCols, nRows, y0)) {
      const w = larguraDaRoda(v, sinal, c);
      if (!w) { semAro++; continue; }                               // sem vértices no aro não dá para saber onde a roda fica
      if (w.dentro <= 0.4) {                                   // encosta no meio: só vale se for uma esfera
        const raio = w.fora;
        if (Math.abs(raio - c.r) <= 0.35 * c.r && !bobas.some(b => Math.abs(b.y - c.y) < 0.5)) bobas.push({ y: +c.y.toFixed(2), diametro: +(2 * c.r).toFixed(2) });
        continue;
      }
      rodas.push({ lado: sinal < 0 ? 'esq' : 'dir', x: +(sinal * (w.dentro + w.fora) / 2).toFixed(2), y: +c.y.toFixed(2), diametro: +(2 * c.r).toFixed(2), largura: +Math.max(0.5, w.fora - w.dentro).toFixed(2), ajuste: c.fracao });
    }
  }
  for (const r of rodas) {
    const par = rodas.find(o => o.lado !== r.lado && Math.abs(o.y - r.y) <= 0.8 && Math.abs(o.diametro - r.diametro) <= 0.8);
    r.par = !!par;
    r.confianca = par && r.ajuste >= 0.97 ? 'alta' : 'média';
  }
  if (!rodas.length) avisos.push('Não achei rodas no modelo. O programa só reconhece rodas em forma de disco que encostam no chão. Esteiras, rodas levantadas e malhas muito simplificadas não aparecem.');
  else if (rodas.some(r => !r.par)) avisos.push('Há roda sem par do outro lado. Confira as rodas na aba Montar.');
  if (semAro) avisos.push('Achei ' + semAro + ' arco(s) de roda sem vértices no aro para medir a largura, e ignorei.');
  return { rodas, bobas, avisos };
}

/* Troca as rodas do robô pelas encontradas (e a roda boba, se achou uma). Devolve quantas peças entraram. */
export function aplicarRodas(robo, achado) {
  if (!achado.rodas.length) return 0;
  robo.pecas = robo.pecas.filter(p => p.tipo !== 'roda' && (p.tipo !== 'boba' || !achado.bobas.length));
  for (const r of achado.rodas) robo.pecas.push(peca('roda', r.x, r.y, { w: r.largura, l: r.diametro, h: r.diametro }));
  for (const b of achado.bobas.slice(0, 1)) robo.pecas.push(peca('boba', 0, b.y, { w: b.diametro, l: b.diametro, h: b.diametro }));
  return achado.rodas.length + Math.min(1, achado.bobas.length);
}
