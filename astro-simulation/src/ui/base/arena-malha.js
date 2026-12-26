/* ===== Desenho do mapa de uma pista importada (cor e relevo vistos de cima), feito uma vez e guardado. ===== */
import { alturaMalha, lerMalhaPista } from '../../dominio/pista/malha.js';

const PALETA = [[251, 251, 249], [17, 17, 17], [15, 157, 79], [214, 42, 30]];   // branco, preto, verde, vermelho
const cache = new WeakMap();

/* imagem do mapa: a cor lida do arquivo, mais clara e azulada onde o chão sobe, com sombra de relevo vinda do canto superior esquerdo */
function imagemMalha(m) {
  let cv = cache.get(m);
  if (cv) return cv;
  const d = lerMalhaPista(m);
  cv = document.createElement('canvas'); cv.width = d.nx; cv.height = d.ny;
  const cx = cv.getContext('2d'), img = cx.createImageData(d.nx, d.ny);
  const h = (i, j) => alturaMalha(m, (i + 0.5) * d.res, (j + 0.5) * d.res);
  for (let j = 0; j < d.ny; j++) for (let i = 0; i < d.nx; i++) {
    const z = Math.max(0, h(i, j)), sx = (h(i + 1, j) - h(i - 1, j)) / 2, sy = (h(i, j + 1) - h(i, j - 1)) / 2;
    const luz = 1 + Math.max(-0.3, Math.min(0.3, -(sx + sy) * 0.35)), sobe = 0.38 * Math.min(1, z / 12);
    const p = PALETA[d.cor[j * d.nx + i]] || PALETA[0], k = (j * d.nx + i) * 4;
    img.data[k] = Math.min(255, (p[0] + (150 - p[0]) * sobe) * luz);
    img.data[k + 1] = Math.min(255, (p[1] + (178 - p[1]) * sobe) * luz);
    img.data[k + 2] = Math.min(255, (p[2] + (196 - p[2]) * sobe) * luz);
    img.data[k + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  cache.set(m, cv);
  return cv;
}

export function desenharMalha(c, m) {
  const d = lerMalhaPista(m);
  c.save(); c.imageSmoothingEnabled = false;
  c.drawImage(imagemMalha(m), 0, 0, d.nx * d.res, d.ny * d.res);
  c.restore();
}
