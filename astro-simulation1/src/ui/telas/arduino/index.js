/* ===== Tela do código SPIKE (Python) e lista de ligações e compras. ===== */
import { gerarSpike, listaPecas, tabelaLigacoes } from '../../../servicos/spike/gerador.js';
import { estado } from '../../app/estado.js';
import { MODULOS } from '../../app/telas.js';
import { $, el } from '../../base/dom.js';

export function renderArduino() {
  const codigo = gerarSpike(estado.robo, estado.programa);
  const pre = $('#codigo');
  pre.textContent = '';
  for (const linha of codigo.split('\n')) {
    const i = linha.indexOf('#');
    if (i < 0) pre.append(linha + '\n');
    else pre.append(linha.slice(0, i), el('span', { class: 'com' }, linha.slice(i)), '\n');
  }
  $('#placa-nome').textContent = 'Para o hub SPIKE Prime, no app SPIKE 3 (Python).';
  const tabela = (id, linhas) => {
    const t = $(id);
    t.textContent = '';
    for (const [a, b] of linhas) t.append(el('tr', null, el('td', null, a), el('td', null, String(b))));
  };
  tabela('#ligacoes', tabelaLigacoes(estado.robo));
  tabela('#compras', listaPecas(estado.robo).map(([n, q]) => [n, q + '×']));
}

MODULOS.arduino = { abrir: renderArduino, atualizar: renderArduino };
