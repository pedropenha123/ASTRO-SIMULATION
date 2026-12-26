/* ===== Formas geométricas básicas das peças e conversão para as coordenadas do robô. ===== */

export const ret = (w, y0, y1) => [[-w / 2, y0], [-w / 2, y1], [w / 2, y1], [w / 2, y0]];

export const circulo = (r, n) => Array.from({ length: n }, (_, i) => {
  const a = (i + 0.5) / n * Math.PI * 2;
  return [+(Math.sin(a) * r).toFixed(2), +(Math.cos(a) * r).toFixed(2)];
});

export const dec = v => +v.toFixed(2);

/* ponto local da peça (dx para a direita, dy para a frente) no sistema do robô */
export function noRobo(p, dx, dy) {
  const a = (p.rot || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [p.x + dx * c + dy * s, p.y - dx * s + dy * c];
}
