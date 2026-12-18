/* ===== Malha STL do chassi e molde plano para corte. ===== */
import { malhaBico } from '../../dominio/robo/bico.js';
import { triangular } from '../../nucleo/poligonos.js';

export function gerarSTL(robo) {
  const { pontos, tri } = triangular(robo.chassi.pontos);
  const h = robo.chassi.esp * 10, out = ['solid chassi'];
  const face = (a, b, c) => {
    const u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const m = Math.hypot(...n) || 1;
    out.push('facet normal ' + n.map(q => (q / m).toFixed(4)).join(' '), ' outer loop',
      ...[a, b, c].map(q => '  vertex ' + q.map(z => z.toFixed(3)).join(' ')), ' endloop', 'endfacet');
  };
  const P = (q, z) => [q[0] * 10, q[1] * 10, z];
  for (const [a, b, c] of tri) { face(P(a, h), P(b, h), P(c, h)); face(P(a, 0), P(c, 0), P(b, 0)); }
  pontos.forEach((a, i) => {
    const b = pontos[(i + 1) % pontos.length];
    face(P(a, 0), P(b, 0), P(b, h)); face(P(a, 0), P(b, h), P(a, h));
  });
  for (const b of robo.pecas.filter(q => q.tipo === 'bico'))      // cada bico, a partir do perfil de lado
    for (const t of malhaBico(robo, b).tris) face(...t.map(q => q.map(x => x * 10)));
  out.push('endsolid chassi');
  return out.join('\n');
}

export function gerarMolde(robo) {
  const pts = robo.chassi.pontos, xs = pts.map(p => p[0] * 10), ys = pts.map(p => -p[1] * 10);
  const x0 = Math.min(...xs) - 5, y0 = Math.min(...ys) - 5, w = Math.max(...xs) - x0 + 5, h = Math.max(...ys) - y0 + 5;
  const marcas = robo.pecas.map(p => {
    const x = p.x * 10, y = -p.y * 10;
    return '<path d="M' + (x - 2) + ' ' + y + 'h4M' + x + ' ' + (y - 2) + 'v4" stroke="#888" stroke-width="0.3"/>';
  }).join('');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + w.toFixed(1) + 'mm" height="' + h.toFixed(1) + 'mm" viewBox="' + [x0, y0, w, h].map(q => q.toFixed(1)).join(' ') + '">' +
    '<polygon points="' + pts.map(p => (p[0] * 10).toFixed(1) + ',' + (-p[1] * 10).toFixed(1)).join(' ') + '" fill="none" stroke="#000" stroke-width="0.4"/>' + marcas + '</svg>';
}
