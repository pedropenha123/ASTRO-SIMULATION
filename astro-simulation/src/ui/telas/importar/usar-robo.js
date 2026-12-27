/* ===== Passo final do carrinho (arquivo ou fotos): converter, pôr no robô e avisar o que mudou. ===== */
import { aplicarCorpo, converterRobo } from '../../../servicos/importacao/robo-de-malha.js';
import { aplicarRodas } from '../../../servicos/importacao/rodas-na-malha.js';
import { abrirAba } from '../../app/navegacao.js';
import { avisar } from '../../app/estado.js';
import { TELAS } from '../../app/telas.js';
import { campoL, numero, selo, tabela } from '../../base/componentes.js';
import { el } from '../../base/dom.js';
import { cm } from './orientacao-ui.js';

/* Rodas que o programa achou no modelo: tabela e um botão para pô-las no robô (com "Desfazer" em Montar). */
function cartaoRodas(a) {
  const lado = { esq: 'esquerda', dir: 'direita' }, caixa = el('div', { class: 'rodas-achadas' });
  caixa.append(el('h3', null, 'Rodas achadas no modelo'));
  if (a.rodas.length) {
    caixa.append(tabela(['Roda', 'Para a frente (cm)', 'Diâmetro (cm)', 'Largura (cm)', 'Confiança'],
      a.rodas.map(r => ({ c: [lado[r.lado], cm(r.y), cm(r.diametro), cm(r.largura), selo(r.confianca, r.confianca === 'alta' ? 'ok' : 'aviso')] })), { empilha: true }));
    if (a.bobas.length) caixa.append(el('p', { class: 'nota' }, 'Bola de apoio: ' + cm(a.bobas[0].diametro) + ' cm de diâmetro, a ' + cm(a.bobas[0].y) + ' cm do centro, na linha do meio.'));
    const saida = el('p', { class: 'nota' });
    caixa.append(el('div', { class: 'linha-botoes' }, el('button', { onclick: () => {
      let n = 0;
      TELAS.montar.aplicar(r => { n = aplicarRodas(r, a); });
      saida.textContent = n + ' peça(s) entraram em Montar no lugar das rodas que o robô tinha. "Desfazer" em Montar volta o robô anterior.';
    } }, 'Colocar estas rodas no robô')), saida,
    el('p', { class: 'nota' }, 'As rodas são procuradas pela silhueta do modelo visto de lado. Motores e sensores não são reconhecidos: posicione-os em Montar. Confira o resultado na aba Montar antes de simular.'));
  } else caixa.append(el('p', { class: 'nota' }, 'Nenhuma roda reconhecida. Motores e sensores você posiciona em Montar.'));
  if (a.avisos.length) caixa.append(el('ul', { class: 'lista-aviso' }, ...a.avisos.map(t => el('li', null, t))));
  return caixa;
}

/* obter() devolve a malha já orientada { v, i, c, avisos } ou lança um erro com a explicação.
   opc.rodas = false desliga a procura de rodas (as silhuetas de fotos não têm o detalhe necessário). */
export function blocoUsarNoRobo(obter, nomeInicial, opc = {}) {
  const nome = el('input', { type: 'text', maxlength: '30', value: nomeInicial });
  let dx = 0, dy = 0;
  const chassi = el('input', { type: 'checkbox', checked: 'checked' }), saida = el('div');
  const marca = el('label', { class: 'marca-caixa' }, chassi, 'Usar o contorno como chassi do robô (as colisões do simulador passam a seguir esse contorno)');
  const botao = el('button', { class: 'primario' }, 'Usar no robô');
  function usar() {
    saida.textContent = '';
    botao.disabled = true; botao.textContent = 'Convertendo…';
    setTimeout(() => {
      try {
        const m = obter(), res = converterRobo(m, { nome: nome.value, dx, dy, procurarRodas: opc.rodas !== false });
        TELAS.montar.aplicar(r => aplicarCorpo(r, res, { comoChassi: chassi.checked }));
        const med = res.medidas;
        saida.append(el('p', { class: 'nota ok' }, 'Pronto: o robô agora tem ' + cm(med.largura) + ' × ' + cm(med.comprimento) + ' × ' + cm(med.altura) + ' cm. O corpo aparece no 3D da aba Montar.'),
          res.rodas ? cartaoRodas(res.rodas) : el('p', { class: 'nota' }, 'O programa não descobre rodas, motores nem sensores a partir de fotos. Posicione as peças na aba Montar sobre o corpo importado e confira a bitola e o diâmetro das rodas.'),
          ...(res.avisos.length ? [el('ul', { class: 'lista-aviso' }, ...res.avisos.map(a => el('li', null, a)))] : []),
          el('div', { class: 'linha-botoes' }, el('button', { onclick: () => abrirAba('montar') }, 'Abrir a aba Montar')));
        avisar('Corpo importado. "Desfazer" na aba Montar volta o robô anterior.');
      } catch (e) {
        saida.append(el('p', { class: 'erro-imp' }, e.message));
      } finally { botao.disabled = false; botao.textContent = 'Usar no robô'; }
    }, 30);
  }
  botao.addEventListener('click', usar);
  return el('div', { class: 'usar-robo' },
    el('div', { class: 'campos-imp' }, campoL('Nome do robô', nome), campoL('Deslocar para os lados (cm)', numero(0, -20, 20, 0.1, v => { dx = v; }), 'Positivo vai para a direita.'),
      campoL('Deslocar para a frente (cm)', numero(0, -20, 20, 0.1, v => { dy = v; }), 'Positivo vai para a frente.')),
    marca, el('div', { class: 'linha-botoes' }, botao), saida);
}
