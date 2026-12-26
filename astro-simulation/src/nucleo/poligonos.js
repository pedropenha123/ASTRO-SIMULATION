/* ===== Área e triangulação de polígonos. ===== */

export function areaPoli(p) { return p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2; }

export function triangular(poli) {
  const p = areaPoli(poli) < 0 ? poli.slice().reverse() : poli.slice();
  const idx = p.map((_, i) => i), tri = [];
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const dentro = (q, a, b, c) => cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0;
  let guarda = 500;
  while (idx.length > 3 && guarda--) {
    let achou = false;
    for (let i = 0; i < idx.length; i++) {
      const a = p[idx[(i + idx.length - 1) % idx.length]], b = p[idx[i]], c = p[idx[(i + 1) % idx.length]];
      if (cr(a, b, c) <= 0) continue;
      if (idx.some(j => p[j] !== a && p[j] !== b && p[j] !== c && dentro(p[j], a, b, c))) continue;
      tri.push([a, b, c]); idx.splice(i, 1); achou = true; break;
    }
    if (!achou) idx.splice(0, 1);
  }
  if (idx.length === 3) tri.push(idx.map(i => p[i]));
  return { pontos: p, tri };
}
