/* ===== Lista da vistoria: o que está certo, o que falta e de onde vem cada regra. ===== */
import { selo } from '../../base/componentes.js';
import { el } from '../../base/dom.js';

const TIPO_SELO = { ok: ['ok', 'ok'], falta: ['falta', 'erro'], na: ['não se aplica', 'info'] };
const GRUPOS = [['manual', 'Regras do manual da OBR 2026'], ['simulador', 'Conferência do simulador']];

/* v: resultado de vistoriar(). declarar(id, valor): quando existe, os itens de declaração ganham uma caixa para o aluno marcar */
export function listaVistoria(v, { declarar, declaracoes } = {}) {
  const blocos = GRUPOS.map(([g, titulo]) => {
    const itens = v.itens.filter(i => i.grupo === g);
    if (!itens.length) return null;
    return el('div', { class: 'vist-grupo' }, el('h4', null, titulo), el('ul', { class: 'vist-lista' }, ...itens.map(i => {
      const [txt, tipo] = TIPO_SELO[i.status];
      const caixa = declarar && i.tipo === 'declaracao'
        ? el('label', { class: 'marca-caixa vist-decl' }, el('input', { type: 'checkbox', 'data-decl': i.id, checked: declaracoes && declaracoes[i.id] ? 'checked' : null, onchange: e => declarar(i.id, e.target.checked) }), 'Declaro que está certo')
        : null;
      return el('li', { class: 'vist-item ' + i.status, 'data-item': i.id, 'data-status': i.status },
        el('div', { class: 'vist-cab' }, selo(txt, tipo), el('span', { class: 'vist-rotulo' }, i.rotulo), selo(i.nivel === 'obrigatorio' ? 'obrigatório' : 'recomendado', i.nivel === 'obrigatorio' ? 'aviso' : 'info'),
          i.tipo === 'declaracao' ? selo('declaração', 'info') : null),
        el('small', null, i.detalhe + (i.status === 'falta' ? ' ' + i.dica : '')),
        el('small', { class: 'vist-ref' }, i.ref), caixa);
    })));
  });
  return el('div', { class: 'vist-blocos' }, ...blocos);
}

/* itens que faltam, obrigatórios primeiro (para o aviso na tela) */
export function itensQueFaltam(v) {
  return v.itens.filter(i => i.status === 'falta').sort((a, b) => (a.nivel === 'obrigatorio' ? 0 : 1) - (b.nivel === 'obrigatorio' ? 0 : 1));
}
