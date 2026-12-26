// Fotos sintéticas de um carrinho visto de cima e de lado, com fundo liso, sombra leve e ruído. Só para os testes.
let semente = 12345;
const rnd = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 4294967296; };

function imagem(w, h, fundo) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = (i - x) / w, g = (x / w + y / h) * 6 - 6;       // gradiente suave de iluminação
    for (let c = 0; c < 3; c++) data[i * 4 + c] = fundo[c] + g + (rnd() - 0.5) * 8;
    data[i * 4 + 3] = 255;
  }
  return { w, h, data };
}
const pinta = (img, x, y, cor) => {
  if (x < 0 || y < 0 || x >= img.w || y >= img.h) return;
  const k = (y * img.w + x) * 4;
  for (let c = 0; c < 3; c++) img.data[k + c] = cor[c] + (rnd() - 0.5) * 8;
};

/* pxPorCm px por cm. Robô: 16 cm de largura, 22 de comprimento, com bico chanfrado (a frente é mais estreita) e um furo (parafuso) no meio.
   Visto de cima: frente para cima. */
export function fotoDeCima({ pxPorCm = 10, larg = 800, alt = 600, dx = 0 } = {}) {
  const img = imagem(larg, alt, [226, 224, 220]), cx = larg / 2 + dx, cy = alt / 2;
  const W = 16 * pxPorCm, L = 22 * pxPorCm;
  for (let y = 0; y < alt; y++) for (let x = 0; x < larg; x++) {
    const u = (x - cx) / pxPorCm, v = -(y - cy) / pxPorCm;          // cm: u direita, v frente
    if (Math.abs(v) > 11) continue;
    const meia = v > 5 ? 8 - (v - 5) * (3 / 6) : 8;                  // bico: de 16 cm a 13 cm de largura nos últimos 6 cm
    if (Math.abs(u) > meia) continue;
    if (Math.hypot(u, v) < 0.8) continue;                           // furo
    pinta(img, x, y, v > 5 ? [200, 40, 40] : [40, 70, 160]);
  }
  return { img, W, L };
}

/* Visto de lado, frente para a direita: corpo de 6 cm de altura e uma torre de 4 cm na parte de trás (de y=-8 a y=0), rodas de 5 cm de diâmetro tocando o chão. */
export function fotoDeLado({ pxPorCm = 10, larg = 800, alt = 400, frente = 'direita' } = {}) {
  const img = imagem(larg, alt, [226, 224, 220]), cx = larg / 2, chao = 300;
  for (let y = 0; y < alt; y++) for (let x = 0; x < larg; x++) {
    let u = (x - cx) / pxPorCm; if (frente === 'esquerda') u = -u;    // u: posição ao longo do comprimento, positivo à frente
    const z = (chao - y) / pxPorCm;
    if (u < -11 || u > 11 || z < 0) continue;
    const alto = u >= -8 && u <= 0 ? 10 : 6;
    if (z <= alto) pinta(img, x, y, z > 6 ? [60, 160, 80] : [40, 70, 160]);
  }
  return img;
}
