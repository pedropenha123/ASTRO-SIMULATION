/* ===== Regras de pontuação da prova (configuráveis). ===== */
import { limitar } from '../../nucleo/matematica.js';

/* Regras de prova: valores configuráveis do simulador. Só os pontos dos ladrilhos e o limite de 25° das rampas vêm do manual. */
const REGRAS_PADRAO = {
  nome: 'Padrão do simulador', tempoMax: 300, rodadas: 1, bonusChegada: 60, penalFalha: 5, penalReposicao: 0, penalColisao: 0,
  bonusTempo: 0, colisao: 'falha', reposicoes: 3, vitimaViva: 0, vitimaMorta: 0,
};

const REGRAS_LIMITES = {
  tempoMax: [30, 1800], rodadas: [1, 5], bonusChegada: [0, 500], penalFalha: [0, 100], penalReposicao: [0, 100], penalColisao: [0, 100],
  bonusTempo: [0, 5], reposicoes: [0, 20], vitimaViva: [0, 200], vitimaMorta: [0, 200],
};

export function normalizarRegras(r) {
  const o = Object.assign({}, REGRAS_PADRAO);
  if (r && typeof r === 'object') {
    if (typeof r.nome === 'string' && r.nome.trim()) o.nome = r.nome.slice(0, 40);
    if (r.colisao === 'falha' || r.colisao === 'registrar') o.colisao = r.colisao;
    for (const k in REGRAS_LIMITES) if (Number.isFinite(+r[k]) && r[k] !== null && r[k] !== '') o[k] = limitar(+r[k], REGRAS_LIMITES[k][0], REGRAS_LIMITES[k][1]);
  }
  return o;
}

export const REGRAS_PRESETS = {
  padrao: Object.assign({}, REGRAS_PADRAO),
  resgate: Object.assign({}, REGRAS_PADRAO, { nome: 'Sala de resgate (exemplo)', tempoMax: 480, bonusChegada: 0, vitimaViva: 30, vitimaMorta: 20, colisao: 'registrar', penalColisao: 5, penalFalha: 0 }),
  treino: Object.assign({}, REGRAS_PADRAO, { nome: 'Treino livre', tempoMax: 600, penalFalha: 0, penalReposicao: 0, reposicoes: 20, colisao: 'registrar' }),
};
