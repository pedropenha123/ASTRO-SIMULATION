/* ===== Desafio de sala: o que o professor define para os alunos (formato guardado e enviado). ===== */
import { limitar } from '../../nucleo/matematica.js';
import { saneCenarioDeSala } from '../projeto.js';
import { ITENS_VISTORIA, NIVEIS_ITEM, nivelPadrao } from './vistoria-itens.js';
import { novoId } from '../../nucleo/ids.js';

export const MODOS_VISTORIA = { avisar: 'Avisar o que falta e deixar entregar', bloquear: 'Não deixar entregar com item obrigatório faltando' };
export const LARGURA_PADRAO_CM = 25;

const texto = (s, max, padrao) => typeof s === 'string' && s.trim() ? s.trim().slice(0, max) : padrao;
const inteiro = (v, a, b, padrao) => Number.isFinite(+v) && v !== null && v !== '' ? limitar(Math.round(+v), a, b) : padrao;

function normalizarVistoria(v) {
  const o = v && typeof v === 'object' ? v : {};
  const itens = nivelPadrao();
  if (o.itens && typeof o.itens === 'object') for (const it of ITENS_VISTORIA) if (Object.hasOwn(NIVEIS_ITEM, o.itens[it.id])) itens[it.id] = o.itens[it.id];
  return {
    modo: o.modo === 'bloquear' ? 'bloquear' : 'avisar', itens,
    largMaxCm: Number.isFinite(+o.largMaxCm) && o.largMaxCm !== null && o.largMaxCm !== '' && +o.largMaxCm > 0 ? limitar(+o.largMaxCm, 8, 100) : null,
    pontosMin: inteiro(o.pontosMin, 0, 5000, 0),
  };
}

/* confere um desafio vindo da tela, de um código ou de um arquivo. Devolve { desafio } ou { erro } */
export function normalizarDesafio(d) {
  const o = d && typeof d === 'object' ? d : {};
  const titulo = texto(o.titulo, 60, 'Desafio da turma');
  let cen;
  try { cen = saneCenarioDeSala({ pista: Object.assign({}, o.pista, { nome: ('Sala: ' + titulo).slice(0, 30) }), regras: o.regras, fisica: { modo: o.fisica } }); }
  catch (e) { return { erro: 'A pista do desafio não é válida.' }; }
  const rodadaS = inteiro(o.rodadaS, 30, 1800, cen.regras.tempoMax);
  return { desafio: {
    v: 1, id: typeof o.id === 'string' && /^[\w-]{1,24}$/.test(o.id) ? o.id : novoId(), titulo, descricao: texto(o.descricao, 600, ''),
    prazoMin: inteiro(o.prazoMin, 1, 480, 45), rodadaS, pista: cen.pista, regras: Object.assign({}, cen.regras, { tempoMax: rodadaS }), fisica: cen.fisica.modo,
    vistoria: normalizarVistoria(o.vistoria),
  } };
}
