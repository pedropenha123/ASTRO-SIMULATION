/* ===== Carrinho a partir de duas fotos (de cima e de lado): contorno em centímetros e corpo 3D aproximado. ===== */
import { construirPorFotos } from '../../../servicos/importacao/duas-vistas.js';
import { LADO_MAX_ROBO_CM } from '../../../servicos/importacao/robo-de-malha.js';
import { girar } from '../../../servicos/importacao/foto-contorno.js';
import { campoL, cartao, numero, opcoes } from '../../base/componentes.js';
import { el } from '../../base/dom.js';
import { imagemDeBlob, pintarSegmento } from './arquivos.js';
import { caixaVista, cm } from './orientacao-ui.js';
import { blocoUsarNoRobo } from './usar-robo.js';

const GIRO_TOPO = [['0', 'para cima'], ['3', 'para a direita'], ['2', 'para baixo'], ['1', 'para a esquerda']];   // quartos de giro para pôr a frente para cima

export function painelRoboFotos() {
  let comprimento = 0, largura = 0, tolerancia = 42, resultado = null;
  const msg = el('div'), vista = caixaVista('Modelo 3D montado pelas fotos');
  const fotoTopo = el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Foto do carrinho visto de cima' });
  const fotoLado = el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Foto do carrinho visto de lado' });
  const giroTopo = opcoes(GIRO_TOPO, '0', () => { }), frenteLado = opcoes([['direita', 'para a direita'], ['esquerda', 'para a esquerda']], 'direita', () => { });
  const faixa = el('input', { type: 'range', min: '15', max: '90', value: '42', 'aria-label': 'Sensibilidade para separar o robô do fundo' });
  faixa.addEventListener('input', () => { tolerancia = +faixa.value; });
  const cvTopo = el('canvas', { 'aria-label': 'Foto de cima com o contorno achado' }), cvLado = el('canvas', { 'aria-label': 'Foto de lado com o contorno achado' });
  const medidas = el('p', { class: 'nota' }), previas = el('div', { class: 'par-fotos', hidden: 'hidden' },
    el('figure', null, cvTopo, el('figcaption', null, 'De cima: a parte laranja é o que foi reconhecido como robô.')),
    el('figure', null, cvLado, el('figcaption', null, 'De lado: a parte laranja é o que foi reconhecido como robô.')));
  const botao = el('button', { class: 'primario' }, 'Calcular contorno e corpo');

  async function calcular() {
    msg.textContent = ''; medidas.textContent = ''; resultado = null; previas.hidden = true;
    if (!fotoTopo.files[0] || !fotoLado.files[0]) return msg.append(el('p', { class: 'erro-imp' }, 'Escolha as duas fotos.'));
    if (!(comprimento >= 3 && comprimento <= LADO_MAX_ROBO_CM)) return msg.append(el('p', { class: 'erro-imp' }, 'Meça o comprimento do robô com uma régua (da frente até a traseira) e informe em centímetros.'));
    botao.disabled = true; botao.textContent = 'Calculando…';
    try {
      const topo = girar(await imagemDeBlob(fotoTopo.files[0]), +giroTopo.value), lado = await imagemDeBlob(fotoLado.files[0]);
      const r = construirPorFotos(topo, lado, { comprimentoCm: comprimento, larguraCm: largura || undefined, frenteNaFoto: frenteLado.value, tolerancia });
      resultado = r;
      pintarSegmento(cvTopo, topo, r.segmentos.topo); pintarSegmento(cvLado, lado, r.segmentos.lado); previas.hidden = false;
      medidas.textContent = 'Medidas pelas fotos: ' + cm(r.medidas.largura) + ' de largura × ' + cm(r.medidas.comprimento) + ' de comprimento × ' + cm(r.medidas.altura) + ' de altura (cm).';
      vista.mostrar({ v: r.v, i: r.i, c: r.c });
      msg.append(el('ul', { class: 'lista-aviso' }, ...r.avisos.map(t => el('li', null, t))));
    } catch (e) { msg.append(el('p', { class: 'erro-imp' }, e.message)); vista.mostrar(null); }
    finally { botao.disabled = false; botao.textContent = 'Calcular contorno e corpo'; }
  }
  botao.addEventListener('click', calcular);

  return el('div', { class: 'painel-imp' },
    cartao('1. Tire duas fotos', [
      el('p', null, 'Ponha o carrinho sobre uma folha ou mesa lisa de cor bem diferente da dele. Fotografe bem de cima (câmera paralela à mesa) e bem de lado, com a câmera na altura do robô e o robô inteiro dentro da foto, sem encostar nas bordas.'),
      el('p', { class: 'nota' }, 'O contorno é uma aproximação: as fotos não são medidas por si só, por isso você informa uma medida real feita com régua.'),
      el('div', { class: 'campos-imp' }, campoL('Foto vista de cima', fotoTopo), campoL('Foto vista de lado', fotoLado))]),
    cartao('2. Diga para onde fica a frente e qual o comprimento', [
      el('div', { class: 'campos-imp' },
        campoL('Na foto de cima, a frente do robô aponta', giroTopo), campoL('Na foto de lado, a frente do robô aponta', frenteLado),
        campoL('Comprimento real, da frente à traseira (cm)', numero(0, 0, LADO_MAX_ROBO_CM, 0.1, v => { comprimento = v; }), 'Medido com régua. Vale para as duas fotos.'),
        campoL('Largura real (cm), se quiser conferir', numero(0, 0, LADO_MAX_ROBO_CM, 0.1, v => { largura = v; }), 'Opcional. O programa avisa se as fotos não combinam.'),
        campoL('Sensibilidade do fundo', faixa, 'Se o robô sair cortado ou sobrar fundo na silhueta, mexa aqui.')),
      el('div', { class: 'linha-botoes' }, botao), msg, previas, medidas, vista.no]),
    cartao('3. Colocar no robô', [blocoUsarNoRobo(() => { if (!resultado) throw new Error('Calcule o contorno antes.'); return { v: resultado.v, i: resultado.i, c: resultado.c, avisos: resultado.avisos }; }, 'Carrinho por fotos', { rodas: false })]));
}
