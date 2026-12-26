/* ===== Editor de desafios: formato dos desafios, critérios e conversões (sem tela). ===== */
import { novoId } from '../../../nucleo/ids.js';
import { clonar } from '../../../nucleo/matematica.js';

export const NIVEIS = { basico: 'básico', intermediario: 'intermediário', avancado: 'avançado' };

export const NIVEL_PRESET = {
  basico: { ruido: false, fisica: 'basica', colisao: 'registrar' },
  intermediario: { ruido: true, fisica: 'basica', colisao: 'falha' },
  avancado: { ruido: true, fisica: 'realista', colisao: 'falha' },
};

export const NIVEL_ID = { 'básico': 'basico', 'intermediário': 'intermediario', 'avançado': 'avancado' };

export function criteriosDe(c) {
  const k = c.criterios, L = [];
  if (k.chegou) L.push(['chegou', 'Chegar ao fim da pista']);
  if (k.resgatadas > 0) L.push(['resgatadas', 'Levar pelo menos ' + k.resgatadas + ' vítima(s) à área de resgate', k.resgatadas]);
  if (k.pontos) L.push(['pontos', 'Fazer todos os pontos possíveis', 'max']);
  if (k.semFalha) L.push(['semFalha', 'Sem falhas de progresso']);
  if (k.semColisao) L.push(['semColisao', 'Sem colisões']);
  if (k.tempo > 0) L.push(['tempo', 'Terminar em até ' + k.tempo + ' s', k.tempo]);
  if (!L.length) L.push(['semErro', 'Programa sem erro de execução']);
  return L;
}
/* o mesmo desafio no formato que a Academia e a Competição usam */
export function pronto(c) {
  return { id: c.id, titulo: c.nome, nivel: NIVEIS[c.nivel], pista: () => clonar(c.pista), tempoMax: c.tempoMax, propria: true, ruido: c.ruido, fisica: c.fisica,
    regras: { nome: 'Desafio: ' + c.nome, tempoMax: c.tempoMax, vitimaViva: c.vitimaViva, vitimaMorta: c.vitimaMorta, bonusChegada: 0, colisao: c.colisao },
    objetivo: c.objetivo || 'Desafio criado no editor.', criterios: criteriosDe(c), dica: 'Desafio criado por você: edite os critérios e o cenário no Editor de desafios.' };
}
export function deModelo(d) {
  const cr = { chegou: false, semFalha: false, semColisao: false, pontos: false, resgatadas: 0, tempo: 0 };
  for (const [k, , alvo] of d.criterios) { if (k === 'resgatadas' || k === 'tempo') cr[k] = alvo; else if (k in cr) cr[k] = true; }
  const r = d.regras || {};
  const pista = d.pista();
  if (!pista.cenario) pista.cenario = { partida: { x: 20, y: 45, graus: 90 }, paredes: false, obstaculos: [], vitimas: [], zona: null };
  return { id: novoId(), nome: d.titulo.slice(0, 30), objetivo: d.objetivo, nivel: NIVEL_ID[d.nivel] || 'basico', pista, tempoMax: d.tempoMax, ruido: false, fisica: 'basica',
    colisao: r.colisao || 'falha', vitimaViva: r.vitimaViva !== undefined ? r.vitimaViva : 30, vitimaMorta: r.vitimaMorta !== undefined ? r.vitimaMorta : 20, criterios: cr };
}
export function vazio() {
  return { id: novoId(), nome: 'Novo desafio', objetivo: '', nivel: 'basico', tempoMax: 120, ruido: false, fisica: 'basica', colisao: 'registrar', vitimaViva: 30, vitimaMorta: 20,
    pista: { nome: 'Novo desafio', cols: 5, rows: 4, angulo: 20, celulas: {}, cenario: { partida: { x: 20, y: 60, graus: 90 }, paredes: true, obstaculos: [], vitimas: [], zona: null } },
    criterios: { chegou: false, semFalha: false, semColisao: false, pontos: false, resgatadas: 0, tempo: 0 } };
}
export const garantirCenario = c => { if (!c.pista.cenario) c.pista.cenario = { partida: { x: 20, y: 60, graus: 90 }, paredes: false, obstaculos: [], vitimas: [], zona: null }; return c.pista.cenario; };
export const temLadrilhos = c => Object.keys(c.pista.celulas).length > 0;
export const ladrilhoPartida = c => Object.values(c.pista.celulas).some(q => q.t === 'partida');
export const criteriosAtivos = c => { const k = c.criterios; return k.chegou || k.semFalha || k.semColisao || k.pontos || k.resgatadas > 0 || k.tempo > 0; };
