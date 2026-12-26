/* ===== Passo final do carrinho (arquivo ou fotos): converter, pôr no robô e avisar o que mudou. ===== */
import { aplicarCorpo, converterRobo } from '../../../servicos/importacao/robo-de-malha.js';
import { abrirAba } from '../../app/navegacao.js';
import { avisar } from '../../app/estado.js';
import { TELAS } from '../../app/telas.js';
import { campoL, numero } from '../../base/componentes.js';
import { el } from '../../base/dom.js';
import { cm } from './orientacao-ui.js';

/* obter() devolve a malha já orientada { v, i, c, avisos } ou lança um erro com a explicação */
export function blocoUsarNoRobo(obter, nomeInicial) {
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
        const m = obter(), res = converterRobo(m, { nome: nome.value, dx, dy });
        TELAS.montar.aplicar(r => aplicarCorpo(r, res, { comoChassi: chassi.checked }));
        const med = res.medidas;
        saida.append(el('p', { class: 'nota ok' }, 'Pronto: o robô agora tem ' + cm(med.largura) + ' × ' + cm(med.comprimento) + ' × ' + cm(med.altura) + ' cm. O corpo aparece no 3D da aba Montar.'),
          el('p', { class: 'nota' }, 'O programa não descobre rodas, motores nem sensores a partir do modelo. Posicione as peças na aba Montar sobre o corpo importado e confira a bitola e o diâmetro das rodas.'),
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
