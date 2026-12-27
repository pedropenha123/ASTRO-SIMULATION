/* ===== Tela Outras competições: o que WRO, FLL e RoboCupJunior pedem, se o robô cabe e o que o simulador faz de cada uma. ===== */
import { COMPETICOES, ESTADO, competicao } from '../../../dominio/competicoes/catalogo.js';
import { arenaDaCompeticao, conferirRobo, regrasComTempo } from '../../../servicos/competicoes/conferencia.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { abrirAba, aoMudar } from '../../app/navegacao.js';
import { avisar, estado } from '../../app/estado.js';
import { campoL, cartao, opcoes, selo, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';

const cm = n => (Math.round(n * 10) / 10).toLocaleString('pt-BR');
const SELO = { sim: 'ok', parcial: 'aviso', nao: 'erro' };

const Competicoes = (() => {
  let atual = 'wro', pronto = false;

  function cartaoFonte(c) {
    const f = c.fonte;
    return cartao('Fonte lida', [
      el('p', null, c.resumo),
      el('p', null, el('b', null, f.documento), ' · versão ', f.versao, ' · consultado em ', f.consultado, ' · ', el('a', { href: f.url, target: '_blank', rel: 'noopener' }, 'abrir o documento')),
      el('p', { class: 'nota' }, 'Os números foram lidos do documento por extração automática de texto. Confira no manual da sua etapa: as regras nacionais e regionais podem ser diferentes das internacionais.')]);
  }

  function cartaoRobo(c) {
    const gramas = n => Math.round(n).toLocaleString('pt-BR') + ' g';
    const linhas = conferirRobo(estado.robo, c).map(l => {
      const g = l.unidade === 'g', fmt = n => g ? gramas(n) : cm(n) + ' cm';
      const valor = l.valor === null ? (g ? 'sem peso informado' : 'não calculado') : fmt(l.valor) + (l.origem ? ' (' + l.origem + ')' : '');
      return { c: [el('span', null, l.tema, l.nota ? el('small', { class: 'dica', style: 'display:block' }, l.nota) : null), l.limite === undefined ? '' : fmt(l.limite),
        valor, l.ok === null ? selo(l.rotulo || 'conferir à mão', 'info') : l.ok ? selo('cabe', 'ok') : selo('passa do limite', 'erro')] };
    });
    return cartao('Seu robô cabe?', [tabela(['Medida', 'Limite', 'Seu robô', 'Situação'], linhas, { empilha: true }),
      el('p', { class: 'nota' }, 'Medidas do robô atual da aba Montar, com as peças e o corpo importado. O peso vem dos valores que você informou em Montar, em "Peso do robô". Se o limite é "antes da largada", vale o robô na posição de partida.')]);
  }

  function cartaoSimulador(c) {
    return cartao('O que o simulador faz desta competição', [tabela(['Item', 'No simulador', 'Observação'], c.itens.map(i => ({ c: [i.tema, selo(ESTADO[i.estado], SELO[i.estado]), i.nota || ''] })), { empilha: true })]);
  }

  function cartaoUsar(c) {
    const saida = el('div'), arena = arenaDaCompeticao(c);
    const tempo = el('button', { onclick: () => { estado.regras = regrasComTempo(estado.regras, c); aoMudar('regras'); saida.textContent = ''; saida.append(el('p', { class: 'nota ok' }, 'Tempo da rodada: ' + c.tempoRodadaS + ' s. Os demais valores das regras ficaram como estavam; a pontuação desta competição não é aplicada.')); avisar('Tempo da rodada ajustado para ' + c.tempoRodadaS + ' s.'); } }, 'Aplicar o tempo da rodada (' + c.tempoRodadaS + ' s)');
    const botoes = [tempo];
    if (arena) botoes.push(el('button', { onclick: () => { estado.pista = arena; TELAS.pista.sincronizar(); aoMudar('pista'); saida.textContent = ''; saida.append(el('p', { class: 'nota ok' }, c.arena.nome + ' criada na aba Pista.'), el('div', { class: 'linha-botoes' }, el('button', { onclick: () => abrirAba('pista') }, 'Abrir a aba Pista'))); avisar('Arena criada.'); } }, 'Criar arena vazia: ' + c.arena.nome));
    botoes.push(el('button', { onclick: () => abrirAba('importar') }, 'Importar o tapete ou o carrinho do scanner'));
    return cartao('Usar no simulador', [
      el('p', null, c.tempoNota), c.campo ? el('p', null, c.campo.nota) : null, arena ? el('p', { class: 'nota' }, c.arena.nota) : null,
      el('div', { class: 'linha-botoes' }, ...botoes), saida,
      el('p', { class: 'nota' }, 'O simulador não tem os modelos de missão e as peças que se movem. Ele serve para treinar locomoção, sensores, programa e tempo, não para calcular os pontos das missões.')].filter(Boolean));
  }

  function pintar() {
    const c = competicao(atual), corpo = $('#comp-corpo');
    if (!corpo) return;
    corpo.textContent = '';
    corpo.append(cartaoFonte(c), cartaoRobo(c), cartaoSimulador(c), cartaoUsar(c));
  }

  function montar() {
    const R = $('#v-competicoes');
    R.textContent = '';
    const sel = opcoes(COMPETICOES.map(c => [c.id, c.nome]), atual, v => { atual = v; pintar(); }, 'comp-escolha');
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Outras competições', 'Veja o que cada manual pede, se o seu robô cabe e o que dá para treinar no simulador.'),
      cartao('Escolha a competição', [campoL('Competição', sel)]), el('div', { id: 'comp-corpo', class: 'painel-imp' })));
    pintar();
  }

  return {
    iniciar() { },
    abrir() { montar(); pronto = true; },
    fechar() { },
    atualizar() { if (pronto && $('#comp-corpo') && $('#v-competicoes').classList.contains('ativa')) pintar(); },
    projetoAberto() { },
  };
})();

MODULOS.competicoes = Competicoes;
TELAS.competicoes = {};
