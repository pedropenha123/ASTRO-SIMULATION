// Malhas de carrinho para testar o reconhecimento de rodas: só para os testes.
const { caixa } = require('./malhas.js');

/* cilindro com o eixo no x: centro (xc, yc, zc), raio r, largura larg */
function cilindroX(xc, yc, zc, r, larg, n = 48) {
  const t = [], p = (x, a) => [x, yc + r * Math.cos(a), zc + r * Math.sin(a)];
  for (let k = 0; k < n; k++) {
    const a = 2 * Math.PI * k / n, b = 2 * Math.PI * (k + 1) / n, x0 = xc - larg / 2, x1 = xc + larg / 2;
    t.push([p(x0, a), p(x1, a), p(x1, b)], [p(x0, a), p(x1, b), p(x0, b)]);                 // pneu
    t.push([[x0, yc, zc], p(x0, b), p(x0, a)], [[x1, yc, zc], p(x1, a), p(x1, b)]);         // tampas
  }
  return t;
}
function esfera(xc, yc, zc, r, nu = 24, nv = 14) {
  const t = [], p = (u, w) => [xc + r * Math.sin(w) * Math.cos(u), yc + r * Math.sin(w) * Math.sin(u), zc + r * Math.cos(w)];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const u0 = 2 * Math.PI * i / nu, u1 = 2 * Math.PI * (i + 1) / nu, w0 = Math.PI * j / nv, w1 = Math.PI * (j + 1) / nv;
    t.push([p(u0, w0), p(u1, w0), p(u1, w1)], [p(u0, w0), p(u1, w1), p(u0, w1)]);
  }
  return t;
}
/* triângulos soltos -> { v: Float32Array, i: Uint32Array } */
function malha(tris) {
  const v = [], i = [];
  for (const t of tris) for (const q of t) { i.push(v.length / 3); v.push(...q); }
  return { v: Float32Array.from(v), i: Uint32Array.from(i) };
}

/* Carrinho de 14,6 × 16 cm: corpo de 10 × 16 cm com o fundo a 2,8 cm do chão, duas rodas de 5,6 cm de diâmetro
   (largura 2 cm, de 5,6 a 7,6 cm do centro), uma bola de apoio de 2,4 cm atrás e um sensor na frente. */
function triangulosDoCarro({ yRodas = 3, semBola = false } = {}) {
  const t = [...caixa(-5, -8, 2.8, 5, 8, 6.4), ...cilindroX(-6.6, yRodas, 2.8, 2.8, 2), ...cilindroX(6.6, yRodas, 2.8, 2.8, 2), ...caixa(-1, 8, 3, 1, 9.5, 4.4)];
  if (!semBola) t.push(...esfera(0, -6, 1.2, 1.2));
  return t;
}
const carroComRodas = opc => malha(triangulosDoCarro(opc));
/* só uma caixa apoiada no chão, sem roda nenhuma */
const carroSemRodas = () => malha(caixa(-8, -10, 0, 8, 10, 6));
/* esteiras: duas caixas compridas de cada lado, com fundo reto */
const carroDeEsteiras = () => malha([...caixa(-6, -7, 0, -3, 7, 3.5), ...caixa(3, -7, 0, 6, 7, 3.5), ...caixa(-3, -6, 2, 3, 6, 6)]);

module.exports = { cilindroX, esfera, malha, triangulosDoCarro, carroComRodas, carroSemRodas, carroDeEsteiras };
