/* ===== Tela Desempenho: estatísticas e importação de provas reais. ===== */
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { concluiu, resumoDe } from '../../../servicos/analise/estatisticas.js';
import { problemasDe, quebraPontos } from '../../../servicos/analise/problemas.js';
import { relatorioDesempenhoPDF } from '../../../servicos/relatorio/desempenho-pdf.js';
import { colunas } from '../../../servicos/analise/registro.js';
import { baixar, nomeArquivo } from '../../app/arquivos.js';
import { avisar } from '../../app/estado.js';
import { abaAtual } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { campoL, cartao, kpi, opcoes, resultadoTexto, selo, seloOrigem, tabela, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { corSerie, fmt, quando } from '../../base/formato.js';
import { Graf, caminhoDe, serieDe } from '../../base/graficos.js';

const Desempenho = (() => {
  const METRICAS = [
    // chave, rótulo, casas, melhor ('max' | 'min' | null)
    ['pontos', 'Pontos', 0, 'max'], ['tempo', 'Tempo (s)', 1, null], ['falhas', 'Falhas', 0, 'min'], ['colisoes', 'Colisões', 0, 'min'], ['reposicoes', 'Reposições', 0, 'min'],
    ['pontosPorMin', 'Pontos por minuto', 1, 'max'], ['distancia', 'Distância percorrida (cm)', 0, null], ['velMedia', 'Velocidade média em movimento (cm/s)', 1, null], ['velMax', 'Velocidade máxima (cm/s)', 1, null],
    ['tempoParado', 'Tempo parado (s)', 1, 'min'], ['pctForaLinha', 'Tempo fora da linha (%)', 1, 'min'], ['erroRMS', 'Erro de linha RMS (cm)', 2, 'min'], ['erroMax', 'Erro de linha máximo (cm)', 1, 'min'], ['oscilacoes', 'Correções por segundo', 2, 'min'],
  ];
  const CONTEXTOS = { pista: 'Pista', competicao: 'Competição', diagnostico: 'Diagnóstico', real: 'Prova real', academia: 'Academia' };
  const st = { origem: 'todas', contexto: 'todos', pista: 'todas', metrica: 'tempo', sel: [], foco: null, limpar: false };
  let sujo = false, relogioLimpar = 0;
  const raiz = () => $('#v-desempenho');
  const cssVar = n => (getComputedStyle(document.documentElement).getPropertyValue(n) || '').trim() || '#888';

  function filtrar() {
    return Registro.carregar().filter(r => (st.origem === 'todas' || r.origem === st.origem) && (st.contexto === 'todos' || r.contexto === st.contexto) && (st.pista === 'todas' || r.pista.nome === st.pista))
      .sort((a, b) => a.quando < b.quando ? -1 : 1);
  }
  const m = (r, k) => r.metricas && r.metricas[k] !== undefined && r.metricas[k] !== null ? r.metricas[k] : null;

  function relatorioExecucao(r) {
    const L = [];
    L.push('RELATÓRIO DA EXECUÇÃO — origem: ' + (r.origem === 'real' ? 'DADO REAL (informado pelo usuário)' : 'SIMULAÇÃO'));
    L.push('Data: ' + quando(r.quando) + ' | Contexto: ' + (CONTEXTOS[r.contexto] || r.contexto) + (r.rotulo ? ' | ' + r.rotulo : ''));
    L.push('Robô: ' + r.robo.nome + (r.robo.vmax ? ' (vel. máx. ' + r.robo.vmax + ' cm/s, bitola ' + r.robo.bitola + ' cm)' : '') + ' | Pista: ' + r.pista.nome + ' | Programa: ' + r.programa.nome);
    if (r.fisica) L.push('Física: ' + r.fisica.modo + ' | ruído nos sensores: ' + (r.ruido ? 'ligado' : 'desligado') + ' | tempo máximo ' + (r.regras ? r.regras.tempoMax + ' s' : '—'));
    L.push('');
    L.push('Resultado: ' + resultadoTexto(r) + ' | ' + r.resultado.pontos + (r.resultado.pontosMax ? ' de ' + r.resultado.pontosMax : '') + ' pontos | ' + fmt(r.resultado.tempo, 1) + ' s | falhas ' + r.resultado.falhas);
    if (r.nota) L.push('Observação: ' + r.nota);
    if (r.origem === 'real') { L.push('Sem trilha nem métricas de movimento: esta execução veio de uma planilha.'); return L.join('\n'); }
    const q = quebraPontos(r);
    L.push('Pontos: ladrilhos ' + q.ladrilhos + ', chegada ' + q.chegada + ', vítimas ' + q.vitimas + ', descontos ' + q.penalidades);
    L.push('');
    L.push('Métricas:');
    for (const [k, rot, c] of METRICAS) if (m(r, k) !== null) L.push('  ' + rot + ': ' + fmt(m(r, k), c));
    const pr = problemasDe(r);
    L.push('');
    L.push('Observações do analisador:');
    pr.forEach(p => L.push('  - [' + p.nivel + '] ' + (p.t !== undefined && p.t !== null ? fmt(p.t, 1) + ' s: ' : '') + p.texto + (p.dica ? ' Dica: ' + p.dica : '')));
    return L.join('\n');
  }

  /* ---------- filtros (montados uma vez) ---------- */
  function montar() {
    const R = raiz();
    R.textContent = '';
    const tudo = Registro.carregar();
    const pistas = [...new Set(tudo.map(r => r.pista.nome))];
    const filtros = el('div', { class: 'campos-l' },
      campoL('Origem', opcoes([['todas', 'Simulado e real'], ['simulado', 'Só simulado'], ['real', 'Só dados reais']], st.origem, v => { st.origem = v; corpo(); }, 'dp-origem')),
      campoL('Contexto', opcoes([['todos', 'Todos'], ...Object.entries(CONTEXTOS)], st.contexto, v => { st.contexto = v; corpo(); }, 'dp-contexto')),
      campoL('Pista', opcoes([['todas', 'Todas'], ...pistas.map(p => [p, p])], st.pista, v => { st.pista = v; corpo(); }, 'dp-pista')),
      campoL('Métrica no gráfico', opcoes(METRICAS.map(q => [q[0], q[1]]), st.metrica, v => { st.metrica = v; corpo(); }, 'dp-metrica')));
    const arq = el('input', { type: 'file', accept: '.csv,text/csv,text/plain', id: 'dp-arq', hidden: 'hidden' });
    arq.addEventListener('change', async () => {
      const f = arq.files[0]; arq.value = '';
      if (!f) return;
      try { const n = Registro.importarReais(await f.text()); avisar(n + ' resultado(s) real(is) importado(s).'); montar(); }
      catch (e) { avisar('Não foi possível importar: ' + e.message); }
    });
    const limpar = el('button', { id: 'dp-limpar', onclick: () => {
      if (!st.limpar) { st.limpar = true; limpar.textContent = 'Clique de novo para apagar tudo'; clearTimeout(relogioLimpar); relogioLimpar = setTimeout(() => { st.limpar = false; limpar.textContent = 'Apagar histórico'; }, 4000); return; }
      Registro.limpar(); st.limpar = false; st.sel = []; st.foco = null; montar(); avisar('Histórico apagado.');
    } }, 'Apagar histórico');
    const botoes = el('div', { class: 'linha-botoes' },
      el('button', { id: 'dp-csv', onclick: () => baixar('execucoes_' + nomeArquivo() + '.csv', Registro.paraCSV(filtrar())) }, 'Exportar tabela (CSV)'),
      el('button', { id: 'dp-pdf', class: 'principal', onclick: gerarPDF }, 'Relatório em PDF'),
      el('button', { id: 'dp-json', onclick: () => baixar('execucoes_' + nomeArquivo() + '.json', Registro.paraJSON()) }, 'Exportar tudo (JSON, com trilhas)'),
      el('button', { id: 'dp-importar', onclick: () => arq.click() }, 'Importar resultados reais (CSV)'),
      el('button', { id: 'dp-modelo', onclick: () => baixar('modelo_resultados_reais.csv', 'data,prova,tempo_s,pontos,falhas,observacao\n2026-12-12,Treino na mesa,95.2,150,1,exemplo de linha: apague e use os seus resultados') }, 'Baixar modelo de CSV'),
      limpar, arq);
    botoes.append(el('p', { class: 'nota' }, 'No PDF, o simulado e o real ficam em seções separadas. Clique numa linha do histórico antes de gerar para incluir os detalhes dessa execução.'));
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Desempenho', 'Histórico de tudo que o robô fez na simulação, mais os resultados de provas reais que você importar. Resultado simulado e real aparecem separados e com selos diferentes, e nunca são somados.'),
      cartao('Filtros e arquivos', [filtros, botoes], { dir: [selo('simulação', 'sim'), selo('real só por CSV', 'real')] }),
      el('div', { id: 'dp-corpo', class: 'mod-pag' })));
    corpo();
  }

  /* PDF com o que está filtrado na tela; se uma linha da tabela está aberta, os detalhes dela entram no fim */
  function gerarPDF() {
    const lista = filtrar();
    if (!lista.length) return avisar('Não há execuções com esses filtros para o relatório.');
    const rot = { simulado: 'só simulado', real: 'só dados reais' }, filtros = [];
    if (st.origem !== 'todas') filtros.push('Origem: ' + rot[st.origem]);
    if (st.contexto !== 'todos') filtros.push('Contexto: ' + (CONTEXTOS[st.contexto] || st.contexto));
    if (st.pista !== 'todas') filtros.push('Pista: ' + st.pista);
    const foco = lista.find(r => r.id === st.foco) || null;
    try { baixar('relatorio_desempenho_' + nomeArquivo() + '.pdf', relatorioDesempenhoPDF({ lista, filtros, destaque: foco && foco.origem !== 'real' ? foco : null })); }
    catch (e) { avisar('Não foi possível montar o PDF: ' + e.message); }
  }

  function estatTabela(lista) {
    const linhas = [];
    for (const origem of ['simulado', 'real']) {
      const R = resumoDe(lista, origem);
      if (!R) continue;
      const col = (k, c) => { const q = R.colunas[k]; return q.media === null ? '—' : fmt(q.media, c) + (q.desvio !== null ? ' ± ' + fmt(q.desvio, c) : ''); };
      const ok = origem === 'real' ? '—' : fmt(R.concluidas / R.n * 100, 0) + '%';
      linhas.push({ c: [el('span', null, origem === 'real' ? selo('real', 'real') : selo('simulado', 'sim')), String(R.n), ok, col('pontos', 1), col('tempo', 1), col('falhas', 1), col('velMedia', 1), col('erroRMS', 2), col('pctForaLinha', 1)] });
    }
    return tabela(['Origem', { t: 'Execuções', num: true }, { t: 'Concluídas', num: true }, { t: 'Pontos (média ± desvio)', num: true }, { t: 'Tempo s', num: true }, { t: 'Falhas', num: true }, { t: 'Vel. média cm/s', num: true }, { t: 'Erro RMS cm', num: true }, { t: 'Fora da linha %', num: true }], linhas);
  }

  function corpo() {
    const C = $('#dp-corpo'); if (!C) return;
    sujo = false;
    C.textContent = '';
    const lista = filtrar();
    if (!Registro.carregar().length) {
      C.append(cartao('Histórico', [el('p', { class: 'nota' }, 'Ainda não há execuções. Cada vez que o robô roda na aba Pista, na Competição ou nos ensaios do Diagnóstico, o resultado e a trilha ficam guardados aqui. Para comparar com a prova de verdade, importe um CSV com os seus resultados reais.')]));
      return;
    }
    if (!lista.length) { C.append(cartao('Histórico', [el('p', { class: 'nota' }, 'Nenhuma execução com esses filtros.')])); return; }
    st.sel = st.sel.filter(id => lista.some(r => r.id === id));
    if (st.foco && !lista.some(r => r.id === st.foco)) st.foco = null;
    const corO = r => r.origem === 'real' ? 'var(--s3)' : 'var(--s1)';

    // resumo
    C.append(cartao('Estatísticas', [estatTabela(lista), el('p', { class: 'nota' }, 'Desvio padrão pequeno em várias execuções do mesmo programa e da mesma pista indica que o resultado é repetível. As médias de simulados só se comparam com as de reais para ter uma ideia, já que a simulação não reproduz piso, bateria nem iluminação da prova.')]));

    // gráficos
    const ult = lista.slice(-30);
    const itens = ult.map((r, i) => ({ rotulo: String(lista.length - ult.length + i + 1), valor: r.resultado.pontos, cor: corO(r), tracejado: r.origem === 'real' }));
    const [chave, rotM, casas] = METRICAS.find(q => q[0] === st.metrica);
    const val = r => chave === 'pontos' ? r.resultado.pontos : chave === 'tempo' ? r.resultado.tempo : chave === 'falhas' ? r.resultado.falhas : m(r, chave);
    const series = ['simulado', 'real'].map((o, i) => ({ nome: o === 'real' ? 'real' : 'simulado', cor: o === 'real' ? 'var(--s3)' : 'var(--s1)', dados: lista.map((r, j) => [j + 1, val(r), r]).filter(q => q[1] !== null && q[2].origem === o).map(q => [q[0], q[1]]) })).filter(s => s.dados.length);
    C.append(el('div', { class: 'grade' },
      cartao('Pontos por execução', [Graf.barras({ itens, larg: 520, alt: 200, yTitulo: 'pontos', rotulo: 'Pontos por execução' }), el('div', { class: 'legenda-h' }, el('span', null, el('i', { style: 'background:var(--s1)' }), 'simulado'), el('span', null, el('i', { style: 'background:var(--s3);opacity:.55' }), 'real')), el('p', { class: 'nota' }, 'Eixo horizontal: número da execução na ordem do tempo' + (lista.length > 30 ? ' (as 30 mais recentes)' : '') + '.')]),
      cartao(rotM + ' ao longo das execuções', [series.length ? Graf.linhas({ series, larg: 520, alt: 200, xTitulo: 'execução nº', yTitulo: rotM, yMin: chave === 'pontos' || chave === 'tempo' || chave === 'falhas' ? 0 : undefined, rotulo: rotM }) : el('p', { class: 'nota' }, 'Essa métrica só existe em execuções simuladas com trilha gravada.')])));

    // tabela
    const linhas = lista.slice().reverse().map(r => ({
      id: r.id, sel: st.foco === r.id,
      c: [el('input', { type: 'checkbox', 'aria-label': 'Selecionar para comparar', checked: st.sel.includes(r.id) ? 'checked' : null, onclick: e => { e.stopPropagation(); alternar(r.id); } }),
        quando(r.quando), r.origem === 'real' ? selo('real', 'real') : selo('simulado', 'sim'), CONTEXTOS[r.contexto] || r.contexto, r.pista.nome, r.programa.nome, resultadoTexto(r),
        String(r.resultado.pontos), fmt(r.resultado.tempo, 1), String(r.resultado.falhas), fmt(m(r, 'velMedia'), 1), fmt(m(r, 'erroRMS'), 2), r.amostras && r.amostras.length > 3 ? '✓' : '—',
        el('span', { class: 'linha-botoes' },
          el('button', { disabled: r.amostras && r.amostras.length > 3 ? null : 'disabled', title: 'Reproduzir no Replay', onclick: e => { e.stopPropagation(); TELAS.replay.abrirExecucao(r.id); } }, 'Replay'),
          el('button', { title: 'Apagar esta execução', onclick: e => { e.stopPropagation(); Registro.remover(r.id); st.sel = st.sel.filter(x => x !== r.id); if (st.foco === r.id) st.foco = null; montar(); } }, 'Apagar'))],
    }));
    C.append(cartao('Histórico (' + lista.length + ')', [tabela(['', 'Data', 'Origem', 'Contexto', 'Pista', 'Programa', 'Resultado', { t: 'Pontos', num: true }, { t: 'Tempo s', num: true }, { t: 'Falhas', num: true }, { t: 'Vel. cm/s', num: true }, { t: 'Erro RMS', num: true }, 'Trilha', ''], linhas, { aoClicar: id => { st.foco = id; corpo(); } }),
      el('p', { class: 'nota' }, 'Marque de 2 a 4 execuções para comparar. Clique numa linha para ver o relatório dela. Só as 6 execuções mais recentes guardam a trilha completa.')]));

    if (st.sel.length >= 2) C.append(comparacao(st.sel.map(id => lista.find(r => r.id === id))));
    const foco = lista.find(r => r.id === st.foco);
    if (foco) C.append(detalhe(foco));
  }

  function alternar(id) {
    const i = st.sel.indexOf(id);
    if (i >= 0) st.sel.splice(i, 1);
    else if (st.sel.length >= 4) return avisar('Compare até 4 execuções por vez.');
    else st.sel.push(id);
    corpo();
  }

  function comparacao(recs) {
    const nomes = recs.map((r, i) => String.fromCharCode(65 + i));
    const legenda = el('div', { class: 'legenda-h' }, ...recs.map((r, i) => el('span', null, el('i', { style: 'background:' + corSerie(i) }), nomes[i] + ': ' + quando(r.quando) + ' · ' + r.pista.nome + ' · ' + resultadoTexto(r))));
    const valor = (r, k) => k === 'pontos' ? r.resultado.pontos : k === 'tempo' ? r.resultado.tempo : k === 'falhas' ? r.resultado.falhas : m(r, k);
    const linhas = METRICAS.map(([k, rot, c, melhor]) => {
      const vs = recs.map(r => valor(r, k)), ok = vs.filter(v => v !== null);
      const alvo = melhor && ok.length > 1 && recs.every(r => r.origem === recs[0].origem) ? (melhor === 'max' ? Math.max(...ok) : Math.min(...ok)) : null;
      return { c: [rot, ...vs.map(v => v === null ? '—' : (alvo !== null && v === alvo ? el('b', null, fmt(v, c)) : fmt(v, c)))] };
    });
    const corpoCart = [legenda, tabela(['Métrica', ...nomes.map(n => ({ t: n, num: true }))], linhas), el('p', { class: 'nota' }, 'Em negrito: o melhor valor, quando todas as execuções são do mesmo tipo (simuladas ou reais). Dados reais não têm métricas de movimento.')];
    const comTraco = recs.filter(r => r.amostras && r.amostras.length > 3);
    if (recs.length === 2 && comTraco.length === 2) corpoCart.push(el('div', { class: 'linha-botoes' }, el('button', { id: 'dp-lado', onclick: () => TELAS.replay.abrirComparacao(recs[0].id, recs[1].id) }, 'Ver as duas lado a lado no Replay')));
    else if (recs.length > 2) corpoCart.push(el('p', { class: 'nota' }, 'Para o replay lado a lado, marque só 2 execuções com trilha.'));
    if (comTraco.length >= 2) {
      const veloc = comTraco.map(r => ({ nome: nomes[recs.indexOf(r)], cor: corSerie(recs.indexOf(r)), dados: serieDe(r, 'vl', (a, C) => (a[C.vl] + a[C.vr]) / 2) }));
      corpoCart.push(el('h4', null, 'Velocidade ao longo do tempo (cm/s)'), Graf.linhas({ series: veloc, larg: 640, alt: 200, xTitulo: 'tempo (s)', rotulo: 'Velocidade das execuções comparadas' }));
      const err = comTraco.filter(r => colunas(r).erro !== undefined).map(r => ({ nome: nomes[recs.indexOf(r)], cor: corSerie(recs.indexOf(r)), dados: serieDe(r, 'erro') }));
      if (err.length >= 2) corpoCart.push(el('h4', null, 'Distância do sensor à linha (cm)'), Graf.linhas({ series: err, larg: 640, alt: 180, xTitulo: 'tempo (s)', rotulo: 'Erro de linha das execuções comparadas' }));
      const mesma = comTraco.every(r => r.pista.nome === comTraco[0].pista.nome);
      if (mesma) corpoCart.push(el('h4', null, 'Trajetórias na pista'), el('div', { class: 'arena-quadro' }, Graf.trilhas(comTraco[0].pista.snap, comTraco.map(r => ({ pts: caminhoDe(r), cor: cssVar('--s' + (recs.indexOf(r) % 5 + 1)) })), 520)));
      else corpoCart.push(el('p', { class: 'nota' }, 'As trajetórias só são sobrepostas quando as execuções são na mesma pista.'));
    } else corpoCart.push(el('p', { class: 'nota' }, 'Os gráficos precisam de pelo menos duas execuções simuladas com trilha gravada.'));
    return cartao('Comparação entre execuções', corpoCart);
  }

  function detalhe(r) {
    const itens = [el('div', { class: 'kpis' }, kpi('Origem', r.origem === 'real' ? 'real' : 'simulado'), kpi('Resultado', resultadoTexto(r)), kpi('Pontos', r.resultado.pontos + (r.resultado.pontosMax ? ' / ' + r.resultado.pontosMax : '')), kpi('Tempo', fmt(r.resultado.tempo, 1) + ' s'), kpi('Falhas', String(r.resultado.falhas)))];
    if (r.origem !== 'real') {
      const q = quebraPontos(r);
      itens.push(tabela(['Métrica', { t: 'Valor', num: true }], METRICAS.filter(([k]) => m(r, k) !== null).map(([k, rot, c]) => ({ c: [rot, fmt(m(r, k), c)] }))));
      itens.push(el('p', { class: 'nota' }, `Pontos: ladrilhos ${q.ladrilhos} · chegada ${q.chegada} · vítimas ${q.vitimas} · descontos ${q.penalidades}`));
      itens.push(el('ul', { class: 'diag' }, ...problemasDe(r).map(p => el('li', null, selo(p.nivel, p.nivel), el('span', null, (p.t !== undefined && p.t !== null ? fmt(p.t, 1) + ' s · ' : '') + p.texto), p.dica ? el('small', null, p.dica) : null))));
    } else itens.push(el('p', { class: 'nota' }, 'Dado real informado por você' + (r.nota ? ': ' + r.nota : '') + '. Sem trilha nem métricas de movimento.'));
    itens.push(el('div', { class: 'linha-botoes' },
      el('button', { class: 'principal', disabled: r.amostras && r.amostras.length > 3 ? null : 'disabled', onclick: () => TELAS.replay.abrirExecucao(r.id) }, 'Ver no Replay'),
      el('button', { id: 'dp-rel', onclick: () => baixar('relatorio_execucao_' + r.id + '.txt', relatorioExecucao(r)) }, 'Exportar relatório (texto)')));
    return cartao('Relatório da execução', itens, { dir: [seloOrigem(r)] });
  }

  MODULOS.desempenho = {
    iniciar() { montar(); },
    abrir() { montar(); },
    fechar() { },
    atualizar() { },
    projetoAberto() { },
  };
  return {
    avisarNovo() { sujo = true; if (abaAtual === 'desempenho') montar(); },
    relatorioExecucao,
  };
})();

TELAS.desempenho = Desempenho;
