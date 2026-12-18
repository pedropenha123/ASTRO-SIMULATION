/* ===== Tipos de ladrilho da pista. ===== */
import { RETA, arco, bezier, cruzamento } from './formas.js';

/* Cada ladrilho é desenhado "entrando por baixo". Portas: 0 cima, 1 direita, 2 baixo, 3 esquerda. */
export const LADRILHOS = {
  partida:     { nome: 'Partida', portas: [0, 2], linhas: [RETA] },
  reta:        { nome: 'Reta', portas: [2, 0], linhas: [RETA] },
  curva:       { nome: 'Curva', portas: [2, 1], linhas: [arco(15, 15, 15, Math.PI, Math.PI * 1.5)] },
  canto:       { nome: 'Canto 90°', portas: [2, 1], linhas: [[[0, 15], [0, 0], [15, 0]]] },
  curvaS:      { nome: 'Curva em S', portas: [2, 0], linhas: [bezier([0, 15], [0, 3], [9, 7], [5, 0]).concat(bezier([5, 0], [1, -7], [0, -5], [0, -15]))] },
  zigzag:      { nome: 'Zigue-zague', portas: [2, 0], linhas: [[[0, 15], [0, 11], [4, 6], [-4, -3], [0, -9], [0, -15]]] },
  gap:         { nome: 'Gap (falha)', portas: [2, 0], linhas: [[[0, 15], [0, 4]], [[0, -4], [0, -15]]], semPonta: true, pontos: 10 },
  verdeE:      cruzamento('Verde: esquerda', ['SW']),
  verdeD:      cruzamento('Verde: direita', ['SE']),
  verdeDepois: cruzamento('Verde depois: siga reto', ['NE']),
  cruz:        cruzamento('Cruzamento sem verde', []),
  beco:        cruzamento('Beco (2 verdes): volte', ['SW', 'SE']),
  obstaculo:   { nome: 'Obstáculo', portas: [2, 0], linhas: [RETA], obstaculo: [-5, -5, 10, 10], pontos: 20 },
  lombada:     { nome: 'Lombada', portas: [2, 0], linhas: [RETA], lombadas: [[-12, -7.5, 24, 1.2], [-12, -0.6, 24, 1.2], [-12, 6.3, 24, 1.2]], pontos: 10 },
  chegada:     { nome: 'Chegada', portas: [2], linhas: [[[0, 15], [0, 0]]], marcas: [{ c: 'vermelho', r: [-15, -1.25, 30, 2.5] }] },
  /* Rampas: rampa = 1 sobe, -1 desce, 0 topo plano. Cada uma vale 10 pontos. */
  rampaSobe:     { nome: 'Rampa: sobe', portas: [2, 0], linhas: [RETA], rampa: 1, pontos: 10 },
  planalto:      { nome: 'Topo da rampa (reto)', portas: [2, 0], linhas: [RETA], rampa: 0, alto: true, pontos: 10 },
  planaltoCurva: { nome: 'Topo da rampa (curva)', portas: [2, 1], linhas: [arco(15, 15, 15, Math.PI, Math.PI * 1.5)], rampa: 0, alto: true, pontos: 10 },
  rampaDesce:    { nome: 'Rampa: desce', portas: [2, 0], linhas: [RETA], rampa: -1, pontos: 10 },
};
