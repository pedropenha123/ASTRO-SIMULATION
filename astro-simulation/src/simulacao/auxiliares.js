/* ===== Constantes e geometria usadas pelo motor de simulação. ===== */

export const FIM = { fim: true };

export const RAIO_VITIMA = 2.5;

export function raioCirculo(ox, oy, dx, dy, cx, cy, r) {        // distância até o círculo ao longo do raio (ou 400)
  const fx = ox - cx, fy = oy - cy, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r * r, d = b * b - c;
  if (d < 0) return 400;
  const t = -b - Math.sqrt(d);
  return t >= 0 ? t : 400;
}
