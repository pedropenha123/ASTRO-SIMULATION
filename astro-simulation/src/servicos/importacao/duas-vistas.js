/* ===== Corpo 3D aproximado a partir de duas fotos (de cima e de lado): interseção das duas silhuetas, em blocos. ===== */
import { escalaDe, segmentar } from './foto-contorno.js';

const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const MAX_FACES = 5500;

/* quatro cantos de cada face de um bloco de lado c em (x,y,z) (cantos mínimos), na ordem anti-horária vista de fora */
function cantos(f, x, y, z, c) {
  const [a, b, d] = f, X = x + c, Y = y + c, Z = z + c;
  if (a) { const px = a > 0 ? X : x; return a > 0 ? [[px, y, z], [px, Y, z], [px, Y, Z], [px, y, Z]] : [[px, y, z], [px, y, Z], [px, Y, Z], [px, Y, z]]; }
  if (b) { const py = b > 0 ? Y : y; return b > 0 ? [[x, py, z], [x, py, Z], [X, py, Z], [X, py, z]] : [[x, py, z], [X, py, z], [X, py, Z], [x, py, Z]]; }
  const pz = d > 0 ? Z : z;
  return d > 0 ? [[x, y, pz], [X, y, pz], [X, Y, pz], [x, Y, pz]] : [[x, y, pz], [x, Y, pz], [X, Y, pz], [X, y, pz]];
}

const amostra = (img, x, y) => {
  const i = Math.max(0, Math.min(img.w - 1, Math.round(x))), j = Math.max(0, Math.min(img.h - 1, Math.round(y))), k = (j * img.w + i) * 4;
  return [img.data[k], img.data[k + 1], img.data[k + 2]];
};

/* top e lado: imagens { w, h, data } (a de cima com a frente do robô para cima).
   opc = { comprimentoCm, larguraCm?, frenteNaFoto: 'direita'|'esquerda', tolerancia }. Devolve { v, i, c, medidas, contorno, avisos } em cm (x direita, y frente, z cima). */
export function construirPorFotos(topo, lado, opc) {
  const L = +opc.comprimentoCm;
  if (!(L >= 3 && L <= 60)) throw new Error('Informe o comprimento do robô (da frente até a traseira) entre 3 e 60 cm.');
  const T = segmentar(topo, { tolerancia: opc.tolerancia }), S = segmentar(lado, { tolerancia: opc.tolerancia });
  const avisos = [...T.avisos.map(a => 'Foto de cima: ' + a), ...S.avisos.map(a => 'Foto de lado: ' + a)];
  const sT = escalaDe(T, L, 'v'), sS = escalaDe(S, L, 'h');
  const W = (T.caixa.x1 - T.caixa.x0 + 1) * sT, H = (S.caixa.y1 - S.caixa.y0 + 1) * sS;
  if (opc.larguraCm) {
    const erro = Math.abs(W - opc.larguraCm) / opc.larguraCm;
    if (erro > 0.08) avisos.push('Pela foto de cima a largura dá ' + W.toFixed(1) + ' cm, e você informou ' + opc.larguraCm + ' cm. A foto pode estar inclinada ou muito perto.');
  }
  const ct = [(T.caixa.x0 + T.caixa.x1 + 1) / 2, (T.caixa.y0 + T.caixa.y1 + 1) / 2], cs = (S.caixa.x0 + S.caixa.x1 + 1) / 2, base = S.caixa.y1 + 1;
  const dir = opc.frenteNaFoto === 'esquerda' ? -1 : 1;
  let c = Math.max(W, L, H) / 70, faces;
  for (let rodada = 0; rodada < 40; rodada++) {
    faces = montar(c); if (faces.n <= MAX_FACES) break; c *= 1.1;
  }
  function montar(c) {
    const nx = Math.ceil(W / c), ny = Math.ceil(L / c), nz = Math.max(1, Math.ceil(H / c)), sol = new Uint8Array(nx * ny * nz);
    const idx = (i, j, k) => (k * ny + j) * nx + i;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const x = -W / 2 + (i + 0.5) * c, y = -L / 2 + (j + 0.5) * c, z = (k + 0.5) * c;
      const tx = Math.floor(ct[0] + x / sT), ty = Math.floor(ct[1] - y / sT), sx = Math.floor(cs + dir * y / sS), sy = Math.floor(base - z / sS);
      if (tx < 0 || ty < 0 || tx >= T.w || ty >= T.h || sx < 0 || sy < 0 || sx >= S.w || sy >= S.h) continue;
      if (T.mascara[ty * T.w + tx] && S.mascara[sy * S.w + sx]) sol[idx(i, j, k)] = 1;
    }
    const v = [], cor = [], tri = [];
    const cheio = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && sol[idx(i, j, k)];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (!sol[idx(i, j, k)]) continue;
      const x = -W / 2 + i * c, y = -L / 2 + j * c, z = k * c;
      for (const f of FACES) {
        if (cheio(i + f[0], j + f[1], k + f[2])) continue;
        const q = cantos(f, x, y, z, c), cx = x + c / 2, cy = y + c / 2, cz = z + c / 2;
        const rgb = f[2] > 0 ? amostra(topo, ct[0] + cx / sT, ct[1] - cy / sT)
          : f[2] < 0 ? [70, 74, 80]
            : amostra(lado, cs + dir * cy / sS, base - cz / sS);
        const o = v.length / 3;
        for (const p of q) { v.push(p[0], p[1], p[2]); cor.push(rgb[0], rgb[1], rgb[2]); }
        tri.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
    }
    return { n: tri.length / 6, v, cor, tri };
  }
  if (!faces.n) throw new Error('As duas silhuetas não se cruzam. Confira se a frente do robô está para cima na foto de cima e para o lado indicado na foto de lado.');
  if (faces.n > MAX_FACES) avisos.push('O corpo ficou com muitos blocos e foi simplificado.');
  avisos.push('Corpo aproximado por duas fotos: só aparece o que as duas silhuetas têm em comum. Cavidades e peças vazadas não aparecem.');
  return {
    v: Float32Array.from(faces.v), i: Uint32Array.from(faces.tri), c: Uint8Array.from(faces.cor),
    medidas: { largura: W, comprimento: L, altura: H, bloco: c }, segmentos: { topo: T, lado: S }, avisos,
  };
}
