/* ===== Traçados de linha dos ladrilhos (arcos, curvas, cruzamentos e marcas verdes). ===== */

export const arco = (cx, cy, r, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + (a1 - a0) * i / n;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});

export const bezier = (p0, p1, p2, p3, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return [0, 1].map(k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]);
});

export const RETA = [[0, 15], [0, -15]];

const CRUZ = [RETA, [[-15, 0], [15, 0]]];

export const QUAD = { SW: [2, 3], SE: [2, 1], NW: [0, 3], NE: [0, 1] };

const VERDE_RET = { SW: [-3.5, 1], SE: [1, 1], NW: [-3.5, -3.5], NE: [1, -3.5] };

const verdes = qs => qs.map(q => ({ c: 'verde', r: [VERDE_RET[q][0], VERDE_RET[q][1], 2.5, 2.5] }));

export const cruzamento = (nome, qs) => ({ nome, portas: [0, 1, 2, 3], linhas: CRUZ, marcas: verdes(qs), verdes: qs, cruz: true, pontos: 10 });

export function girarPonto(x, y, rot) {               // 90° no sentido horário por passo
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) [x, y] = [-y, x];
  return [x, y];
}

export function girarRet(r, rot, cx, cy) {
  const a = girarPonto(r[0], r[1], rot), b = girarPonto(r[0] + r[2], r[1] + r[3], rot);
  return [cx + Math.min(a[0], b[0]), cy + Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
}
