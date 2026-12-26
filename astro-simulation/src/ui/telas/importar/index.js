/* ===== Tela Importar do scanner: carrinho (arquivo 3D ou fotos) e pista com relevo. ===== */
import { MODULOS, TELAS } from '../../app/telas.js';
import { topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { painelPistaArquivo } from './pista-arquivo.js';
import { painelRoboArquivo } from './robo-arquivo.js';
import { painelRoboFotos } from './robo-fotos.js';

const ABAS = [['robo3d', 'Carrinho: arquivo 3D', painelRoboArquivo], ['fotos', 'Carrinho: duas fotos', painelRoboFotos], ['pista', 'Pista: arquivo 3D', painelPistaArquivo]];

const LIMITES = [
  'O programa lê a forma e as medidas do arquivo. Ele não descobre sozinho onde estão rodas, motores e sensores: você posiciona as peças na aba Montar sobre o corpo importado.',
  'A pista importada vale pelo que o simulador sabe usar: cor (preto, verde, vermelho e branco), relevo (rampas e lombadas) e paredes. Missões com peças que se movem, como as da FLL e da WRO, não são simuladas.',
  'A cor da pista só é lida se o arquivo tiver cor nos vértices (PLY ou OBJ com cor) ou textura em GLB. OBJ com textura em arquivo MTL à parte não é lido.',
  'O contorno por fotos é aproximado: ele supõe câmera reta e usa uma medida que você informa. Cavidades e peças vazadas não aparecem. Para um corpo mais fiel, use um scanner 3D.',
  'Arquivos muito grandes são reduzidos para aparecer na tela e para caber no projeto salvo. A pista importada pode ocupar até algumas centenas de quilobytes.',
  'Nada disso foi testado com scanners e fotos reais de carrinhos e pistas. Se algo sair estranho, confira a orientação e a unidade e me conte o que aconteceu.',
];

const Importar = (() => {
  let aba = 'robo3d', pronto = false;
  const paineis = {};
  function mostrar(id) {
    aba = id;
    document.querySelectorAll('#v-importar .abas-imp button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
    for (const k in paineis) paineis[k].hidden = k !== id;
  }
  function montar() {
    const R = $('#v-importar');
    R.textContent = '';
    const botoes = el('div', { class: 'linha-botoes abas-imp' }, ...ABAS.map(([id, rot]) => el('button', { 'data-id': id, 'aria-pressed': 'false', onclick: () => mostrar(id) }, rot)));
    const corpo = el('div');
    for (const [id, , criar] of ABAS) { const p = criar(); p.hidden = true; paineis[id] = p; corpo.append(p); }
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Importar do scanner', 'Traga o seu carrinho e a sua pista de verdade para dentro do simulador: por arquivo 3D de um app de scanner ou, no caso do carrinho, por duas fotos.'),
      botoes, corpo,
      el('details', { class: 'limites' }, el('summary', null, 'O que esta importação faz e o que não faz'), el('ul', null, ...LIMITES.map(t => el('li', null, t))))));
    mostrar(aba);
  }
  return {
    iniciar() { },
    abrir() { if (!pronto) { montar(); pronto = true; } },
    fechar() { },
    atualizar() { },
    projetoAberto() { },
  };
})();

MODULOS.importar = Importar;
TELAS.importar = {};
