/* ===== Tela Analisador de código. ===== */
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { problemasDe } from '../../../servicos/analise/problemas.js';
import { Codigo } from '../../../servicos/codigo/index.js';
import { baixar, copiar, nomeArquivo } from '../../app/arquivos.js';
import { estado } from '../../app/estado.js';
import { abrirAba } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { campoL, cartao, kpi, listaAvisos, opcoes, resultadoTexto, selo, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { fmt, quando } from '../../base/formato.js';

const AnalisadorCodigo = (() => {
  const st = { fonte: 'blocos' };
  const raiz = () => $('#v-codigo');
  const FONTES = [['blocos', 'Programa em blocos (aba Programar)'], ['js', 'JavaScript (guia da Academia)'], ['py', 'Python (guia da Academia)']];
  const fonteDe = () => st.fonte === 'blocos' ? estado.programa : st.fonte === 'js' ? estado.academia.js : estado.academia.py;
  const vazioFonte = () => st.fonte === 'blocos' ? !(estado.programa.main.length || estado.programa.funcs.some(f => f.b.length)) : !fonteDe().trim();

  function analisar() {
    const f = fonteDe();
    const a = Codigo.analisar(st.fonte, f, estado.robo), o = Codigo.otimizar(st.fonte, f, estado.robo);
    return { erros: a.filter(p => p.nivel === 'erro'), falhas: a.filter(p => p.nivel === 'aviso'), sugestoes: a.filter(p => p.nivel === 'info').concat(o), todos: a.concat(o) };
  }

  function relatorio(r) {
    const L = ['ANÁLISE DE CÓDIGO (estática: o código não foi executado)', 'Fonte: ' + FONTES.find(x => x[0] === st.fonte)[1] + ' | robô: ' + estado.robo.nome, ''];
    const bloco = (tit, lista) => { L.push(tit + ' (' + lista.length + ')'); lista.forEach(p => L.push('  - ' + (p.linha ? 'linha ' + p.linha + ': ' : '') + (p.onde ? '[' + p.onde + '] ' : '') + p.texto + (p.dica ? ' → ' + p.dica : ''))); L.push(''); };
    bloco('Erros', r.erros); bloco('Possíveis falhas lógicas', r.falhas); bloco('Sugestões de melhoria', r.sugestoes);
    return L.join('\n');
  }

  function codigoMarcado(texto, avisos) {
    const linhas = texto.split('\n').slice(0, 500), por = {};
    avisos.forEach(a => { if (a.linha) (por[a.linha] = por[a.linha] || []).push(a); });
    return el('div', { class: 'codigo-marcado', id: 'cd-codigo' }, ...linhas.map((t, i) => {
      const m = por[i + 1], cl = m ? (m.some(x => x.nivel === 'erro') ? 'erro' : m.some(x => x.nivel === 'aviso') ? 'aviso' : 'info') : '';
      return el('div', { class: 'lin ' + cl, title: m ? m.map(x => x.texto).join('\n') : null }, el('span', { class: 'n' }, String(i + 1)), el('code', null, t || ' '));
    }));
  }

  function ultimaExecucao() {
    const lista = Registro.carregar().filter(r => r.origem !== 'real' && r.amostras && r.amostras.length > 3);
    if (!lista.length) return el('p', { class: 'nota' }, 'Ainda não há execução simulada. Rode o robô na aba Pista ou na Competição para cruzar a análise do código com o comportamento real do robô na simulação.');
    const rec = lista[lista.length - 1], P = problemasDe(rec).filter(p => p.nivel !== 'info');
    return el('div', { class: 'grade-1' }, el('p', { class: 'nota' }, quando(rec.quando) + ' · ' + rec.pista.nome + ' · programa em ' + rec.programa.tipo + ' · ' + resultadoTexto(rec)),
      P.length ? el('ul', { class: 'diag' }, ...P.map(p => el('li', { class: p.t !== null && p.t !== undefined ? 'clic' : '', onclick: p.t !== null && p.t !== undefined ? () => TELAS.replay.abrirExecucao(rec.id, p.t) : null }, selo(p.nivel === 'erro' ? 'erro' : 'atenção', p.nivel), el('span', null, (p.t !== null && p.t !== undefined ? fmt(p.t, 1) + ' s · ' : '') + p.texto), p.dica ? el('small', null, p.dica) : null)))
        : el('p', { class: 'nota ok' }, 'A execução não apresentou problemas de navegação.'),
      el('div', { class: 'linha-botoes' }, el('button', { id: 'cd-replay', onclick: () => TELAS.replay.abrirExecucao(rec.id) }, 'Abrir no Replay')));
  }

  function montar() {
    const R = raiz(); R.textContent = '';
    const sel = opcoes(FONTES.map(([k, t]) => [k, t]), st.fonte, v => { st.fonte = v; montar(); }, 'cd-fonte');
    if (vazioFonte()) {
      R.append(el('div', { class: 'mod-pag' }, topoMod('Analisador de código', 'Procura erros, falhas lógicas e melhorias no programa. Lê o código sem executá-lo.'),
        cartao('Código a analisar', [el('div', { class: 'campos-l' }, campoL('Fonte', sel)), el('p', { class: 'nota' }, 'O programa escolhido está vazio. Escreva ou carregue um exemplo na aba Programar (blocos) ou na Academia (JavaScript e Python).'),
          el('div', { class: 'linha-botoes' }, el('button', { id: 'cd-abrir', onclick: () => st.fonte === 'blocos' ? abrirAba('programar') : TELAS.academia.abrirEm(st.fonte) }, 'Abrir o editor'))])));
      return;
    }
    const r = analisar();
    const corpoGrupo = (lista, vazio) => lista.length ? listaAvisos(lista, n => TELAS.academia.abrirEm(st.fonte, n)) : el('p', { class: 'nota ok' }, vazio);
    const aoLinha = st.fonte === 'blocos' ? null : n => TELAS.academia.abrirEm(st.fonte, n);
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Analisador de código', 'Análise estática: lê o programa sem executá-lo e procura erros, possíveis falhas lógicas e melhorias. A aba Diagnóstico mede o que acontece na simulação.'),
      el('div', { class: 'grade' },
        cartao('Código analisado', [el('div', { class: 'campos-l' }, campoL('Fonte', sel)),
          el('div', { class: 'kpis' }, kpi('Erros', String(r.erros.length)), kpi('Possíveis falhas', String(r.falhas.length)), kpi('Sugestões', String(r.sugestoes.length))),
          el('p', { class: r.erros.length ? 'nota ruim' : r.falhas.length ? 'nota' : 'nota ok', id: 'cd-resumo' }, r.erros.length ? 'Há erros que impedem ou quebram a execução.' : r.falhas.length ? 'Sem erros, mas há pontos que podem falhar na prova.' : 'Nenhum erro nem falha lógica encontrados.'),
          el('div', { class: 'linha-botoes' }, el('button', { id: 'cd-abrir', onclick: () => st.fonte === 'blocos' ? abrirAba('programar') : TELAS.academia.abrirEm(st.fonte) }, 'Abrir o editor para corrigir'),
            el('button', { id: 'cd-exportar', onclick: () => baixar('analise_codigo_' + nomeArquivo() + '.txt', relatorio(r)) }, 'Exportar análise (texto)'),
            el('button', { id: 'cd-copiar', onclick: () => copiar(relatorio(r)) }, 'Copiar'))], { dir: [selo('análise estática', 'info')] }),
        cartao('Comportamento na última execução simulada', [ultimaExecucao()], { dir: [selo('simulação', 'sim')] })),
      el('div', { class: 'grade' },
        cartao('Erros', [corpoGrupo(r.erros, 'Nenhum erro.')], { dir: [selo(String(r.erros.length), r.erros.length ? 'erro' : 'ok')] }),
        cartao('Possíveis falhas lógicas', [corpoGrupo(r.falhas, 'Nenhuma falha lógica encontrada.')], { dir: [selo(String(r.falhas.length), r.falhas.length ? 'aviso' : 'ok')] }),
        cartao('Sugestões de melhoria', [corpoGrupo(r.sugestoes, 'Sem sugestões.')], { dir: [selo(String(r.sugestoes.length), 'info')] })),
      st.fonte === 'blocos' ? null : cartao('Código com marcações', [codigoMarcado(fonteDe(), r.todos), el('p', { class: 'nota' }, 'Linhas em vermelho têm erro, em amarelo têm aviso. Passe o mouse para ver o motivo.')])));
  }

  MODULOS.codigo = {
    iniciar() { montar(); },
    abrir() { montar(); },
    atualizar() { montar(); },
    projetoAberto() { montar(); },
  };
  return { st, montar };
})();

TELAS.codigo = AnalisadorCodigo;
