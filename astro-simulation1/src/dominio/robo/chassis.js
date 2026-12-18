/* ===== Chassis prontos. ===== */
import { circulo, ret } from './formas.js';
import { peca } from './pecas.js';

const sensoresLinha = (xs, y) => xs.map(x => peca('linha', x, y));

const rodas = (x, y, extra) => [peca('roda', -x, y, extra), peca('roda', x, y, extra)];

/* Em todos, os sensores de baixo ficam perto da roda da frente para o robô subir rampa. */
export const CHASSIS = {
  basico: { nome: 'Básico SPIKE', desc: '2 motores e 2 sensores de cor LEGO', fazer: () => {
    const lego = { modelo: 'lego', w: 2.4, l: 2.4 };
    return { nome: 'Básico SPIKE', rpm: 185, chassi: { pontos: ret(11, -8, 6), z: 2.8, esp: 0.4, cor: '#4f7fb8' },
      pecas: [...rodas(6.7, 2), peca('boba', 0, -6), peca('linha', -1.8, 4.2, lego), peca('linha', 1.8, 4.2, lego), peca('hub', 0, -1.8)] };
  } },
  compacto: { nome: 'Compacto redondo', desc: 'Pequeno, 3 sensores de linha', fazer: () => ({
    nome: 'Compacto redondo', rpm: 185, chassi: { pontos: circulo(7, 20), z: 2.8, esp: 0.4, cor: '#3f9c8f' },
    pecas: [...rodas(7.8, 2.5), peca('boba', 0, -5.2), ...sensoresLinha([-1.8, 0, 1.8], 5.2), peca('hub', 0, -1)] }) },
  quatro: { nome: '4 rodas', desc: '4 motores, 3 sensores e distância', fazer: () => ({
    nome: '4 rodas', rpm: 185, chassi: { pontos: ret(11, -9, 8.5), z: 2.8, esp: 0.4, cor: '#6a6fb5' },
    pecas: [...rodas(6.7, 5), ...rodas(6.7, -5.5), ...sensoresLinha([-1.9, 0, 1.9], 7.8), peca('ultra', 0, 7.6), peca('hub', 0, -0.5)] }) },
  esteiras: { nome: 'Esteiras', desc: 'Passa por lombada, 5 sensores', fazer: () => ({
    nome: 'Esteiras', rpm: 185, chassi: { pontos: ret(10, -8.5, 8.5), z: 3.0, esp: 0.4, cor: '#8a7a4a' },
    pecas: [peca('esteira', -6.7, 0, { l: 17 }), peca('esteira', 6.7, 0, { l: 17 }),
      ...sensoresLinha([-3.6, -1.8, 0, 1.8, 3.6], 8.8), peca('ultra', 0, 8), peca('hub', 0, -1.5)] }) },
  resgate: { nome: 'Resgate OBR', desc: 'Bico chanfrado, sensores MATRIX e garra', fazer: () => ({
    nome: 'Resgate OBR', rpm: 185,
    chassi: { pontos: [[-6, -8], [-6, 5], [-4, 7], [4, 7], [6, 5], [6, -8]], z: 2.8, esp: 0.4, cor: '#4f7fb8' },
    pecas: [...rodas(7.2, 2.5), peca('boba', 0, -6.5),
      ...sensoresLinha([-3.6, -1.8, 0, 1.8, 3.6], 5.4), peca('cor', -2.4, 3.6), peca('cor', 2.4, 3.6),
      peca('ultra', 0, 6.4), peca('garra', 0, 9), peca('hub', 0, -1.8), peca('alca', 0, -2.8)] }) },
  bico: { nome: 'Bico chanfrado', desc: 'Cunha na frente, 5 sensores embaixo', fazer: () => ({
    nome: 'Bico chanfrado', rpm: 185, chassi: { pontos: ret(11, -8, 4), z: 2.8, esp: 0.4, cor: '#4f7fb8' },
    pecas: [...rodas(6.7, 3), peca('boba', 0, -6.5), ...sensoresLinha([-3.6, -1.8, 0, 1.8, 3.6], 5.6), peca('cor', -2.6, 3.4), peca('cor', 2.6, 3.4),
      peca('hub', 0, -2.2), peca('bico', 0, 7.4, { w: 11, ponta: 6, l: 7, h: 3.2, chanfro: 2.6, z: 2.8 }),
      peca('ultra', 0, 6.4, { z: 6.0 }), peca('alca', 0, -3.4)] }) },
  zero: { nome: 'Do zero', desc: 'Só a chapa. Você monta o resto', fazer: () => ({
    nome: 'Meu robô', rpm: 185, chassi: { pontos: ret(12, -8, 8), z: 2.8, esp: 0.4, cor: '#7d8a96' }, pecas: [] }) },
};
