/* ===== Peso do robô: soma dos pesos que o usuário informa por tipo de peça e o peso medido na balança. =====
   O programa não traz peso de peça nenhum: cada valor vem de quem montou o robô. */
import { limitar } from '../../nucleo/matematica.js';
import { TIPOS } from './pecas.js';

export const PESO_MAX_G = 20000;
const CHAVES_PESO = [...Object.keys(TIPOS), 'chassi', 'extra'];
const NOME_PESO = { chassi: 'Chapa do chassi', extra: 'Bateria, cabos e outras peças' };

const nomeDe = k => NOME_PESO[k] || TIPOS[k].nome;
const valido = v => Number.isFinite(+v) && +v > 0;

/* Confere o que veio de arquivo: só chaves conhecidas e valores entre 0 e 20 kg. Devolve null se não sobrar nada. */
export function sanePesos(s) {
  if (!s || typeof s !== 'object') return null;
  const o = {};
  for (const k of CHAVES_PESO) if (valido(s[k])) o[k] = +limitar(+s[k], 0.1, PESO_MAX_G).toFixed(1);
  return Object.keys(o).length ? o : null;
}
export const saneMedido = v => valido(v) ? +limitar(+v, 1, PESO_MAX_G).toFixed(1) : null;

/* Uma linha por tipo de peça presente, mais a chapa e as "outras peças".
   semPeso = o que ainda falta informar; totalG soma só o que foi informado. */
export function pesoDoRobo(robo) {
  const pesos = robo.pesos || {}, contagem = {};
  for (const p of robo.pecas) contagem[p.tipo] = (contagem[p.tipo] || 0) + 1;
  const linhas = [];
  const add = (chave, qtd, obrigatoria) => {
    const unit = valido(pesos[chave]) ? +pesos[chave] : null;
    linhas.push({ chave, nome: nomeDe(chave), qtd, unitG: unit, subtotalG: unit === null ? null : unit * qtd, obrigatoria });
  };
  add('chassi', 1, true);
  for (const k of Object.keys(TIPOS)) if (contagem[k]) add(k, contagem[k], true);
  add('extra', 1, false);
  const totalG = linhas.reduce((s, l) => s + (l.subtotalG || 0), 0);
  const semPeso = linhas.filter(l => l.obrigatoria && l.unitG === null).map(l => l.nome);
  const medidoG = saneMedido(robo.pesoMedidoG);
  return { linhas, totalG, semPeso, completo: semPeso.length === 0, medidoG };
}

/* O que vale contra um limite em gramas.
   medido: foi pesado, vale o medido. soma: só os valores informados (se já passa, passa de qualquer jeito). */
export function pesoContraLimite(robo, limiteG) {
  const p = pesoDoRobo(robo);
  if (p.medidoG !== null) return { valorG: p.medidoG, origem: 'medido', ok: p.medidoG <= limiteG, rotulo: null };
  if (p.totalG > limiteG) return { valorG: p.totalG, origem: p.completo ? 'soma' : 'soma parcial', ok: false, rotulo: null };
  if (p.totalG > 0) {
    return { valorG: p.totalG, origem: p.completo ? 'soma' : 'soma parcial', ok: null,
      rotulo: p.completo ? 'abaixo do limite pela soma; pese para confirmar' : 'faltam pesos; pese o robô' };
  }
  return { valorG: null, origem: null, ok: null, rotulo: null };
}
