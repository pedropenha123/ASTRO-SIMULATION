/* ===== Contornos: casco convexo, simplificação e caixa envolvente de pontos 2D. ===== */

/* Casco convexo (monotone chain), no sentido anti-horário com y para cima. */
export function cascoConvexo(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const meio = arr => {
    const h = [];
    for (const q of arr) {
      while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
      h.push(q);
    }
    h.pop();
    return h;
  };
  return meio(p).concat(meio(p.reverse()));
}

const areaTri = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;

/* Tira vértices de um polígono convexo, sempre o que menos muda a área, até sobrarem `max`. */
export function simplificarConvexo(poli, max) {
  const p = poli.slice();
  while (p.length > Math.max(3, max)) {
    let melhor = 0, menor = Infinity;
    for (let i = 0; i < p.length; i++) {
      const a = areaTri(p[(i + p.length - 1) % p.length], p[i], p[(i + 1) % p.length]);
      if (a < menor) { menor = a; melhor = i; }
    }
    p.splice(melhor, 1);
  }
  return p;
}

function caixaDe(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
