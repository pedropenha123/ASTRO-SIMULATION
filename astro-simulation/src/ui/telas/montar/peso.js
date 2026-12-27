/* ===== Montar: caixa "Peso do robô". O peso de cada tipo de peça vem de quem monta; o programa não inventa valores. ===== */
import { PESO_MAX_G, pesoDoRobo } from '../../../dominio/robo/peso.js';
import { aoMudar } from '../../app/navegacao.js';
import { el } from '../../base/dom.js';

const g = n => Math.round(n).toLocaleString('pt-BR') + ' g';
let aberto = false;

function texto(p) {
  const soma = p.totalG > 0 ? 'Soma dos pesos informados: ' + g(p.totalG) + '.' : 'Nenhum peso informado ainda.';
  const falta = p.totalG > 0 && p.semPeso.length ? ' Faltam: ' + p.semPeso.join(', ') + '.' : '';
  const medido = p.medidoG !== null ? ' Pesado na balança: ' + g(p.medidoG) + '. É esse valor que a conferência das competições usa.' : ' Pese o robô pronto para ter o valor real.';
  return soma + falta + medido;
}

/* ctx: { R, guardar }. Reconstrói só quando o robô muda por fora; digitar um peso só atualiza os totais. */
export function renderPeso(caixa, ctx) {
  const p0 = pesoDoRobo(ctx.R());
  caixa.textContent = '';
  const titulo = el('summary', null, 'Peso do robô'), resumo = el('p', { class: 'nota', id: 'peso-resumo', role: 'status' }), subs = {};
  const gravar = (chave, v) => {
    const r = ctx.R();
    ctx.guardar();
    if (chave === 'medido') { if (v) r.pesoMedidoG = v; else delete r.pesoMedidoG; }
    else { r.pesos = r.pesos || {}; if (v) r.pesos[chave] = v; else delete r.pesos[chave]; if (!Object.keys(r.pesos).length) delete r.pesos; }
    aoMudar('robo');
    atualizar();
  };
  const campo = (id, valor, chave) => {
    const i = el('input', { type: 'number', id, min: '0', max: String(PESO_MAX_G), step: '1', placeholder: 'g', 'aria-label': 'Peso em gramas' });
    if (valor) i.value = valor;
    i.addEventListener('change', () => {
      const v = parseFloat(i.value);
      gravar(chave, Number.isFinite(v) && v > 0 ? Math.min(PESO_MAX_G, Math.round(v * 10) / 10) : null);
    });
    return i;
  };
  function atualizar() {
    const p = pesoDoRobo(ctx.R());
    for (const l of p.linhas) subs[l.chave].textContent = l.subtotalG === null ? '—' : g(l.subtotalG);
    resumo.textContent = texto(p);
    titulo.textContent = 'Peso do robô' + (p.medidoG !== null ? ': ' + g(p.medidoG) + ' (balança)' : p.totalG > 0 ? ': ' + g(p.totalG) + ' (soma)' : '');
  }
  const grade = el('div', { class: 'peso-grade' }, el('b', null, 'Peça'), el('b', null, 'g por unidade'), el('b', null, 'Subtotal'));
  for (const l of p0.linhas) {
    subs[l.chave] = el('span', { class: 'peso-sub' });
    grade.append(el('span', null, l.nome, l.qtd > 1 ? ' × ' + l.qtd : ''), campo('peso-' + l.chave, l.unitG, l.chave), subs[l.chave]);
  }
  const medido = el('label', { class: 'peso-medido' }, 'Peso medido na balança (g)', campo('peso-medido', p0.medidoG, 'medido'));
  caixa.append(titulo,
    el('p', { class: 'nota' }, 'O programa não traz o peso das peças. Digite o peso de uma unidade de cada peça que você pesou, ou só o peso do robô inteiro na balança.'),
    grade, medido, resumo);
  caixa.open = aberto;
  caixa.ontoggle = () => { aberto = caixa.open; };
  atualizar();
}
