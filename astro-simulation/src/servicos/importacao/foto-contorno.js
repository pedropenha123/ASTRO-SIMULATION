/* ===== Contorno do carrinho a partir de fotos: separa o robô do fundo e mede a silhueta em centímetros. ===== */
import { cascoConvexo, simplificarConvexo } from '../../nucleo/contorno.js';

/* img = { w, h, data: RGBA }. quartos = giros de 90° no sentido horário. */
export function girar(img, quartos) {
  const q = ((quartos % 4) + 4) % 4;
  if (!q) return img;
  const { w, h } = img, nw = q === 2 ? w : h, nh = q === 2 ? h : w, data = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [nx, ny] = q === 1 ? [h - 1 - y, x] : q === 2 ? [w - 1 - x, h - 1 - y] : [y, w - 1 - x];
    const a = (y * w + x) * 4, b = (ny * nw + nx) * 4;
    data[b] = img.data[a]; data[b + 1] = img.data[a + 1]; data[b + 2] = img.data[a + 2]; data[b + 3] = img.data[a + 3];
  }
  return { w: nw, h: nh, data };
}

const mediana = v => { v.sort((a, b) => a - b); return v[v.length >> 1]; };

/* cor do fundo: mediana da moldura da foto */
function corDoFundo(img) {
  const { w, h, data } = img, e = Math.max(2, Math.round(Math.min(w, h) * 0.03)), R = [], G = [], B = [];
  const passo = Math.max(1, Math.floor(Math.max(w, h) / 400));
  for (let y = 0; y < h; y += passo) for (let x = 0; x < w; x += passo) {
    if (x >= e && x < w - e && y >= e && y < h - e) continue;
    const k = (y * w + x) * 4; R.push(data[k]); G.push(data[k + 1]); B.push(data[k + 2]);
  }
  return [mediana(R), mediana(G), mediana(B)];
}

function componentes(m, w, h, alvo) {          // marca em `fora` os pixels de valor `alvo` conectados à borda (4 vizinhos)
  const fora = new Uint8Array(w * h), pilha = new Int32Array(w * h);
  let n = 0;
  const poe = i => { if (!fora[i] && m[i] === alvo) { fora[i] = 1; pilha[n++] = i; } };
  for (let x = 0; x < w; x++) { poe(x); poe((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { poe(y * w); poe(y * w + w - 1); }
  while (n) {
    const i = pilha[--n], x = i % w, y = (i - x) / w;
    if (x > 0) poe(i - 1); if (x < w - 1) poe(i + 1); if (y > 0) poe(i - w); if (y < h - 1) poe(i + w);
  }
  return fora;
}

function maiorComponente(m, w, h) {
  const rot = new Int32Array(w * h), pilha = new Int32Array(w * h);
  let melhor = 0, tamMelhor = 0, id = 0;
  for (let s = 0; s < w * h; s++) {
    if (!m[s] || rot[s]) continue;
    id++; let n = 0, tam = 0; pilha[n++] = s; rot[s] = id;
    while (n) {
      const i = pilha[--n], x = i % w, y = (i - x) / w; tam++;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (j >= 0 && m[j] && !rot[j]) { rot[j] = id; pilha[n++] = j; }
    }
    if (tam > tamMelhor) { tamMelhor = tam; melhor = id; }
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = rot[i] === melhor && melhor ? 1 : 0;
  return out;
}

function abrir(m, w, h) {                       // erosão e dilatação 3×3: tira ruído de poucos pixels (a borda da foto repete o pixel vizinho)
  const passo = (src, v) => {
    const o = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let tudo = true, algum = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const s = src[Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))];
        if (s) algum = true; else tudo = false;
      }
      o[y * w + x] = v ? (algum ? 1 : 0) : (tudo ? 1 : 0);
    }
    return o;
  };
  return passo(passo(m, 0), 1);
}

/* Separa o robô do fundo liso. Devolve { w, h, mascara, fundo, caixa:{x0,y0,x1,y1}, avisos } ou lança erro se não achar o robô. */
export function segmentar(img, { tolerancia = 42 } = {}) {
  const { w, h, data } = img, fundo = corDoFundo(img), bruta = new Uint8Array(w * h), t2 = tolerancia * tolerancia;
  for (let i = 0; i < w * h; i++) {
    const dr = data[i * 4] - fundo[0], dg = data[i * 4 + 1] - fundo[1], db = data[i * 4 + 2] - fundo[2];
    bruta[i] = dr * dr + dg * dg + db * db > t2 ? 1 : 0;
  }
  let m = maiorComponente(abrir(bruta, w, h), w, h);
  const vazioFora = componentes(m, w, h, 0);          // o que é 0 e não toca a borda é buraco dentro do robô
  for (let i = 0; i < m.length; i++) if (!m[i] && !vazioFora[i]) m[i] = 1;
  let x0 = w, y0 = h, x1 = -1, y1 = -1, area = 0, naBorda = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!m[y * w + x]) continue;
    area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) naBorda++;
  }
  const frac = area / (w * h), avisos = [];
  if (frac < 0.01) throw new Error('Não achei o robô na foto. Use um fundo liso e de cor bem diferente do robô.');
  if (frac > 0.85) throw new Error('A foto está quase toda ocupada. Afaste a câmera e use um fundo liso.');
  if (naBorda > 0) avisos.push('O robô encosta na borda da foto. Afaste a câmera, senão o contorno fica cortado.');
  if (frac > 0.6) avisos.push('O robô ocupa a maior parte da foto. Afaste um pouco a câmera.');
  return { w, h, mascara: m, fundo, caixa: { x0, y0, x1, y1 }, avisos };
}

/* Escala (cm por pixel) a partir de um comprimento conhecido: `eixo` 'v' mede a altura da silhueta na foto, 'h' a largura. */
export function escalaDe(seg, medidaCm, eixo) {
  const px = eixo === 'v' ? seg.caixa.y1 - seg.caixa.y0 + 1 : seg.caixa.x1 - seg.caixa.x0 + 1;
  return medidaCm / px;
}

/* Contorno visto de cima (frente da foto para cima): polígono em cm, centrado, com no máximo `max` pontos. */
export function contornoDaFoto(seg, cmPorPx, max = 14) {
  const { w, h, mascara: m, caixa: c } = seg, pts = [];
  for (let y = c.y0; y <= c.y1; y++) {
    let a = -1, b = -1;
    for (let x = c.x0; x <= c.x1; x++) if (m[y * w + x]) { if (a < 0) a = x; b = x; }
    if (a >= 0) pts.push([a, y], [b + 1, y]);
  }
  for (let x = c.x0; x <= c.x1; x++) {
    let a = -1, b = -1;
    for (let y = c.y0; y <= c.y1; y++) if (m[y * w + x]) { if (a < 0) a = y; b = y; }
    if (a >= 0) pts.push([x, a], [x + 1, b + 1]);
  }
  const cx = (c.x0 + c.x1 + 1) / 2, cy = (c.y0 + c.y1 + 1) / 2;
  const cm = pts.map(([x, y]) => [(x - cx) * cmPorPx, -(y - cy) * cmPorPx]);
  return simplificarConvexo(cascoConvexo(cm), max);
}
