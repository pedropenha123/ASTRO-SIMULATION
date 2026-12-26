/* ===== Regras de pontuação da prova (configuráveis). ===== */
import { limitar } from '../../nucleo/matematica.js';

/* Regras de prova: valores configuráveis do simulador. O preset "OBR 2026" segue o manual (ver regulamento.js); os demais são do próprio simulador. */
const REGRAS_PADRAO = {
  nome: 'Padrão do simulador', tempoMax: 300, rodadas: 1, bonusChegada: 60, penalFalha: 5, penalReposicao: 0, penalColisao: 0,
  bonusTempo: 0, colisao: 'falha', reposicoes: 3, vitimaViva: 0, vitimaMorta: 0,
  checkpoints: false, multResgate: false, multViva: 1.3, multMorta: 1.3, descartarMenor: false,
};

const REGRAS_BOOLEANAS = ['checkpoints', 'multResgate', 'descartarMenor'];

const REGRAS_LIMITES = {
  tempoMax: [30, 1800], rodadas: [1, 5], bonusChegada: [0, 500], penalFalha: [0, 100], penalReposicao: [0, 100], penalColisao: [0, 100],
  bonusTempo: [0, 5], reposicoes: [0, 20], vitimaViva: [0, 200], vitimaMorta: [0, 200], multViva: [1, 3], multMorta: [1, 3],
};

export function normalizarRegras(r) {
  const o = Object.assign({}, REGRAS_PADRAO);
  if (r && typeof r === 'object') {
    if (typeof r.nome === 'string' && r.nome.trim()) o.nome = r.nome.slice(0, 40);
    if (r.colisao === 'falha' || r.colisao === 'registrar') o.colisao = r.colisao;
    for (const k in REGRAS_LIMITES) if (Number.isFinite(+r[k]) && r[k] !== null && r[k] !== '') o[k] = limitar(+r[k], REGRAS_LIMITES[k][0], REGRAS_LIMITES[k][1]);
    for (const k of REGRAS_BOOLEANAS) if (typeof r[k] === 'boolean') o[k] = r[k];
  }
  return o;
}

/* soma das rodadas; com a regra do manual (3 rodadas), a menor é descartada */
export function totalDasRodadas(pontos, regras) {
  const soma = pontos.reduce((s, x) => s + x, 0);
  return regras.descartarMenor && pontos.length >= 3 ? soma - Math.min(...pontos) : soma;
}

export const REGRAS_PRESETS = {
  padrao: Object.assign({}, REGRAS_PADRAO),
  /* Segue o manual OBR 2026 (Robótica de Resgate, Regional/Estadual): 5 min, 3 rodadas descartando a menor, checkpoints, chegada 60 - 5 x falhas,
     resgate por multiplicadores (sem pontos diretos por vítima) e sem descontos fora do ladrilho de chegada. Reposições: o manual não limita. */
  obr2026: Object.assign({}, REGRAS_PADRAO, { nome: 'OBR 2026 (Regional/Estadual)', tempoMax: 300, rodadas: 3, reposicoes: 20, checkpoints: true, multResgate: true, descartarMenor: true }),
  resgate: Object.assign({}, REGRAS_PADRAO, { nome: 'Sala de resgate (exemplo)', tempoMax: 480, bonusChegada: 0, vitimaViva: 30, vitimaMorta: 20, colisao: 'registrar', penalColisao: 5, penalFalha: 0 }),
  treino: Object.assign({}, REGRAS_PADRAO, { nome: 'Treino livre', tempoMax: 600, penalFalha: 0, penalReposicao: 0, reposicoes: 20, colisao: 'registrar' }),
};
