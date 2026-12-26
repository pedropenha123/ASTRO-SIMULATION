/* ===== Carrinho a partir de um arquivo 3D do scanner (STL, OBJ, PLY ou GLB). ===== */
import { cartao } from '../../base/componentes.js';
import { el } from '../../base/dom.js';
import { FORMATOS_3D } from '../../../servicos/importacao/formato.js';
import { extensoes } from '../../../servicos/importacao/orientacao.js';
import { malhaDeArquivo } from './arquivos.js';
import { blocoUsarNoRobo } from './usar-robo.js';
import { caixaVista, cm, controlesOrientacao, orientada } from './orientacao-ui.js';

export function painelRoboArquivo() {
  let malha = null;
  const msg = el('div'), medidas = el('p', { class: 'nota' }), vista = caixaVista('Modelo 3D do arquivo escolhido');
  const ctl = controlesOrientacao(redesenhar);

  function orientadoAtual() {
    const o = orientada(malha, ctl.valor());
    return { v: o.v, i: malha.i, c: malha.c, avisos: malha.avisos || [] };
  }
  function redesenhar() {
    if (!malha) return;
    const m = orientadoAtual(), e = extensoes(m.v);
    medidas.textContent = 'Medida no mapa: ' + cm(e.tam[0]) + ' de largura × ' + cm(e.tam[1]) + ' de comprimento × ' + cm(e.tam[2]) + ' de altura (cm). Um carrinho da OBR costuma ter de 10 a 25 cm de lado.';
    vista.mostrar(m);
  }
  const arquivo = el('input', { type: 'file', accept: FORMATOS_3D.map(e => '.' + e).join(','), 'aria-label': 'Arquivo 3D do carrinho' });
  arquivo.addEventListener('change', async () => {
    const a = arquivo.files[0];
    msg.textContent = ''; malha = null;
    if (!a) return;
    try {
      malha = await malhaDeArquivo(a);
      ctl.sugerir(malha, 'robo');
      msg.append(el('p', { class: 'nota ok' }, a.name + ': ' + (malha.i.length / 3).toLocaleString('pt-BR') + ' triângulos, formato ' + malha.formato.toUpperCase() + (malha.c ? ', com cor.' : ', sem cor.')),
        ...(malha.avisos && malha.avisos.length ? [el('ul', { class: 'lista-aviso' }, ...malha.avisos.map(t => el('li', null, t)))] : []));
      redesenhar();
    } catch (e) { msg.append(el('p', { class: 'erro-imp' }, e.message)); vista.mostrar(null); medidas.textContent = ''; }
  });

  return el('div', { class: 'painel-imp' },
    cartao('1. Escolha o arquivo do scanner', [
      el('p', null, 'Escaneie o carrinho com um app de scanner 3D no celular (por exemplo Polycam, Scaniverse ou Kiri Engine) e exporte como STL, OBJ, PLY ou GLB. Escolha o arquivo aqui.'),
      arquivo, msg]),
    cartao('2. Confira a orientação e o tamanho', [ctl.no, vista.no, medidas]),
    cartao('3. Colocar no robô', [blocoUsarNoRobo(() => { if (!malha) throw new Error('Escolha um arquivo primeiro.'); return orientadoAtual(); }, 'Carrinho escaneado')]));
}
