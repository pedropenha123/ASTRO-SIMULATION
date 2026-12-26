/* ===== Catálogo de peças, modelos de motor e criação de peças. ===== */
import { novoId } from '../../nucleo/ids.js';

export const TIPOS = {
  roda:    { nome: 'Motor + roda',            w: 2.0, l: 5.6, h: 5.6, z: 0,    cor: '#2a2e33' },
  boba:    { nome: 'Roda boba (esfera)',      w: 2.4, l: 2.4, h: 2.6, z: 0,    cor: '#9aa4ad' },
  esteira: { nome: 'Motor + esteira',         w: 3.0, l: 18,  h: 4.2, z: 0,    cor: '#33383d' },
  hub:     { nome: 'Hub SPIKE Prime',         w: 5.6, l: 8.8, h: 3.2, z: null, cor: '#e9ecef' },
  linha:   { nome: 'Sensor de linha',         w: 1.4, l: 1.6, h: 1.2, z: 1.5,  cor: '#2457a8' },
  tracer:  { nome: 'MATRIX Line Tracer 10CH', w: 8.4, l: 1.6, h: 0.8, z: 1.5,  cor: '#1d3b6e' },
  cor:     { nome: 'Sensor de cor',           w: 1.4, l: 1.6, h: 1.2, z: 1.5,  cor: '#7b3fa8' },
  ultra:   { nome: 'Sensor de distância',     w: 2.6, l: 1.4, h: 2.0, z: 3.6,  cor: '#1c78b8' },
  garra:   { nome: 'Garra (com motor)',       w: 8.0, l: 5.0, h: 1.6, z: 4.4,  cor: '#d9a000' },
  bico:    { nome: 'Bico chanfrado',          w: 8.0, l: 5.0, h: 3.0, z: 2.0,  cor: '#e8640c' },
  alca:    { nome: 'Alça',                    w: 11,  l: 1.2, h: 5.5, z: null, cor: '#e8640c' },
  bloco:   { nome: 'Bloco livre',             w: 4.0, l: 4.0, h: 2.0, z: null, cor: '#7d8a96' },
  cil:     { nome: 'Cilindro livre',          w: 3.0, l: 3.0, h: 3.0, z: null, cor: '#7d8a96' },
};

/* Sensores que existem em duas marcas. Medidas aproximadas: dá para conferir com a régua. */
export const MODELOS = {
  linha: { matrix: { nome: 'MATRIX Color Sensor V3', w: 1.4, l: 1.6 }, lego: { nome: 'Sensor de cor LEGO', w: 2.4, l: 2.4 } },
  cor:   { matrix: { nome: 'MATRIX Color Sensor V3', w: 1.4, l: 1.6 }, lego: { nome: 'Sensor de cor LEGO', w: 2.4, l: 2.4 } },
  ultra: { matrix: { nome: 'MATRIX Laser Sensor', w: 2.6, l: 1.4 }, lego: { nome: 'Sensor de distância LEGO', w: 5.6, l: 2.4 } },
};

const MOTORES = { 185: 'Médio SPIKE (até 1110°/s)', 175: 'Grande SPIKE (até 1050°/s)' };

export function peca(tipo, x, y, extra) {
  const t = TIPOS[tipo];
  const p = { id: novoId(), tipo, x, y, rot: 0, w: t.w, l: t.l, h: t.h, z: t.z, cor: t.cor };
  if (MODELOS[tipo]) p.modelo = 'matrix';
  if (tipo === 'bico') { p.ponta = 5; p.chanfro = 2.0; }
  return Object.assign(p, extra || {});
}

export function mudarModelo(p, modelo) {
  const m = MODELOS[p.tipo][modelo];
  p.modelo = modelo; p.w = m.w; p.l = m.l;
}

export const zBase = (robo, p) => (p.z === null || p.z === undefined) ? robo.chassi.z + robo.chassi.esp : p.z;
