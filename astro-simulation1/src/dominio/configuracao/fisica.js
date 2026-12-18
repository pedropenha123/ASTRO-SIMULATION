/* ===== Parâmetros da física do simulador. ===== */
import { limitar } from '../../nucleo/matematica.js';

/* Física: o modo "basica" é o de sempre (motor com atraso, sem massa). O "realista" tem massa, tração, inércia e gravidade. */
export const FISICA_PADRAO = {
  modo: 'basica', massa: 0.85, atritoPiso: 0.8, atritoRolamento: 0.02, forcaMotor: 2.2, tau: 0.05, restituicao: 0.25,
  difMotores: 0, ruidoLinha: 12, ruidoUltra: 0.4, derivaGiro: 0, ruidoGiro: 0.2,
};

const FISICA_LIMITES = {
  massa: [0.2, 5], atritoPiso: [0.1, 1.5], atritoRolamento: [0, 0.2], forcaMotor: [0.3, 10], tau: [0.01, 0.5], restituicao: [0, 0.9],
  difMotores: [-20, 20], ruidoLinha: [0, 40], ruidoUltra: [0, 5], derivaGiro: [-30, 30], ruidoGiro: [0, 3],
};

export function normalizarFisica(f) {
  const o = Object.assign({}, FISICA_PADRAO);
  if (f && typeof f === 'object') {
    if (f.modo === 'realista' || f.modo === 'basica') o.modo = f.modo;
    for (const k in FISICA_LIMITES) if (Number.isFinite(+f[k]) && f[k] !== null && f[k] !== '') o[k] = limitar(+f[k], FISICA_LIMITES[k][0], FISICA_LIMITES[k][1]);
  }
  return o;
}
