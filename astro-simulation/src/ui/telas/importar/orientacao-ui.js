/* ===== Controles de eixo, unidade, giro e escala, e o visualizador 3D que mostra o resultado na hora. ===== */
import { EIXOS_CIMA, UNIDADES, orientar, sugerir } from '../../../servicos/importacao/orientacao.js';
import { campoL, numero, opcoes } from '../../base/componentes.js';
import { el } from '../../base/dom.js';
import { criarVistaMalha } from '../../base/vista-malha.js';

export function controlesOrientacao(aoMudar) {
  const dispara = () => aoMudar();
  const eixo = opcoes(Object.entries(EIXOS_CIMA), 'z', dispara), un = opcoes(Object.entries(UNIDADES).map(([k, [n]]) => [k, n]), 'cm', dispara);
  const giro = opcoes([['0', '0°'], ['90', '90°'], ['180', '180°'], ['270', '270°']], '0', dispara), esc = numero(1, 0.01, 1000, 0.01, dispara);
  return {
    no: el('div', { class: 'campos-imp' },
      campoL('Eixo que aponta para cima', eixo, 'Se o modelo aparecer deitado ou de cabeça para baixo, troque.'),
      campoL('Unidade do arquivo', un, 'O programa chuta pelo tamanho. Confira a medida abaixo.'),
      campoL('Giro em volta do eixo vertical', giro, 'Põe a frente do robô (ou o começo da pista) para cima no mapa.'),
      campoL('Escala extra (×)', esc, 'Use só se a medida ainda estiver errada.')),
    valor: () => ({ cima: eixo.value, unidade: un.value, giro: +giro.value, escala: +esc.value || 1 }),
    sugerir(malha, tipo) { const s = sugerir(malha, tipo); eixo.value = s.cima; un.value = s.unidade; giro.value = '0'; esc.value = '1'; },
  };
}

/* caixa com o visualizador. `mostrar(malha)` já recebe a malha orientada. Sem WebGL o resto da tela continua funcionando. */
export function caixaVista(rotulo) {
  const cv = el('canvas', { class: 'vista-imp', 'aria-label': rotulo });
  const vista = (() => { try { return criarVistaMalha(cv); } catch (e) { return null; } })();
  new ResizeObserver(() => vista && vista.desenhar()).observe(cv);
  return { no: vista ? cv : el('p', { class: 'nota' }, 'Este navegador não mostra 3D. A importação funciona do mesmo jeito.'), mostrar: (m, o) => vista && vista.mostrar(m, o) };
}

export const orientada = (malha, valores) => orientar(malha, valores);
export const cm = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
