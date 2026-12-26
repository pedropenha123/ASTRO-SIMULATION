/* ===== Tela Assistente técnico. ===== */
import { Registro } from '../../../servicos/analise/armazenamento.js';
import { Assistente } from '../../../servicos/assistente/assistente.js';
import { TOPICOS, topicoPor } from '../../../servicos/assistente/topicos.js';
import { baixar, copiar, nomeArquivo } from '../../app/arquivos.js';
import { avisar, estado } from '../../app/estado.js';
import { MENU, abrirAba } from '../../app/navegacao.js';
import { MODULOS, TELAS } from '../../app/telas.js';
import { cartao, kpi, selo, topoMod } from '../../base/componentes.js';
import { $, el } from '../../base/dom.js';
import { EQUIPE, PROGRAMA } from '../../../nucleo/identidade.js';

const AssistenteUI = (() => {
  const st = { msgs: [], rascunho: '', ocupado: false };
  const raiz = () => $('#v-assistente');
  const NOME_ABA = id => { for (const g of MENU) for (const x of g[1]) if (x[0] === id) return x[2]; return id; };
  const NOME_AREA = { montar: 'Montagem', eletronica: 'Eletrônica', programa: 'Programa', execucoes: 'Execuções simuladas', simulacao: 'Simulação' };
  const ctx = () => ({ robo: estado.robo, programa: estado.programa, fonteProg: estado.fonteProg, academia: estado.academia, fisica: estado.fisica, regras: estado.regras, registros: Registro.carregar() });
  const temIA = () => !!(window.claude && typeof window.claude.use === 'function');
  const ROT_NIVEL = { erro: 'erro', aviso: 'atenção', info: 'info' };
  const SUGESTOES = ['Analise minha última execução', 'Analise meu programa', 'Analise meu robô', 'Por que o robô perde a linha?', 'Como ajusto o PID?', 'O robô não sobe a rampa', 'Como calibrar o sensor de luz?', 'Como funciona o giroscópio?'];

  /* ---------- peças de tela ---------- */
  function botoesAchado(a) {
    const B = [];
    if (a.execucao) B.push(el('button', { class: 'as-replay', onclick: () => TELAS.replay.abrirExecucao(a.execucao, a.t) }, 'Ver no Replay'));
    else if (a.aba) B.push(el('button', { class: 'as-aba', onclick: () => abrirAba(a.aba) }, 'Abrir ' + NOME_ABA(a.aba)));
    if (a.topico && topicoPor(a.topico)) B.push(el('button', { class: 'as-conceito', onclick: () => mostrarTopico(a.topico) }, 'Conceito'));
    return B.length ? el('div', { class: 'linha-botoes mini' }, ...B) : null;
  }
  function itemAchado(a) {
    return el('li', null, selo(ROT_NIVEL[a.nivel] || a.nivel, a.nivel),
      el('span', null, a.titulo, a.texto ? el('small', null, a.texto) : null, botoesAchado(a)));
  }
  const listaAchados = L => el('ul', { class: 'diag as-achados' }, ...L.map(itemAchado));

  function blocoTopico(t) {
    return el('div', { class: 'topico', 'data-topico': t.id },
      el('b', null, t.titulo),
      ...t.texto.map(p => el('p', null, p)),
      t.dicas.length ? el('ul', null, ...t.dicas.map(d => el('li', null, d))) : null,
      t.ver.length ? el('div', { class: 'linha-botoes mini' }, ...t.ver.map(v => el('button', { onclick: () => abrirAba(v) }, 'Abrir ' + NOME_ABA(v)))) : null);
  }
  function renderPartes(partes) {
    return partes.map(p => {
      if (p.t === 'p') return el('p', null, p.texto);
      if (p.t === 'achados') return listaAchados(p.lista);
      if (p.t === 'topico') { const t = topicoPor(p.id); return t ? blocoTopico(t) : null; }
      if (p.t === 'lista') return el('ul', null, ...p.itens.map(i => el('li', null, i)));
      return null;
    }).filter(Boolean);
  }
  function msgEl(m) {
    if (m.quem === 'eu') return el('div', { class: 'msg eu' }, m.texto);
    const rot = m.origem === 'ia' ? 'Gerada por IA (Claude) a partir do resumo do projeto. Pode conter erros: confira antes de usar.' : 'Resposta por regras do simulador, sem IA. Pontuações citadas são as configuradas na aba Competição, não o regulamento oficial.';
    return el('div', { class: 'msg bot ' + (m.origem === 'ia' ? 'ia' : 'regras') },
      ...(m.partes ? renderPartes(m.partes) : [el('p', null, m.texto || '…')]), el('small', null, rot));
  }
  function atualizarChat() {
    const c = $('#as-chat');
    if (!c) return;
    c.textContent = '';
    if (!st.msgs.length) c.append(el('p', { class: 'nota' }, 'Faça uma pergunta ou escolha uma sugestão. As respostas por regras usam os dados deste projeto: robô, programa, ligações e execuções simuladas.'));
    st.msgs.forEach(m => c.append(msgEl(m)));
    c.scrollTop = c.scrollHeight;
  }
  function mostrarTopico(id) {
    st.msgs.push({ quem: 'bot', origem: 'regras', partes: [{ t: 'topico', id }] });
    recortar(); atualizarChat();
    const c = $('#as-chat'); if (c) c.scrollIntoView({ block: 'nearest' });
  }
  const recortar = () => { if (st.msgs.length > 40) st.msgs.splice(0, st.msgs.length - 40); };

  /* ---------- perguntas ---------- */
  function perguntar(texto) {
    texto = String(texto || '').trim();
    if (!texto) { avisar('Escreva uma pergunta.'); return; }
    st.msgs.push({ quem: 'eu', texto });
    const r = Assistente.responder(texto, ctx());
    st.msgs.push({ quem: 'bot', origem: 'regras', partes: r.partes });
    st.rascunho = ''; recortar();
    const ta = $('#as-pergunta'); if (ta) ta.value = '';
    atualizarChat();
  }

  async function perguntarIA() {
    const ta = $('#as-pergunta'), texto = ta ? ta.value.trim() : '';
    if (!texto) { avisar('Escreva a pergunta e depois use "Perguntar ao Claude".'); return; }
    if (st.ocupado) return;
    st.msgs.push({ quem: 'eu', texto });
    const m = { quem: 'bot', origem: 'ia', texto: 'Pensando…' };
    st.msgs.push(m); st.rascunho = ''; if (ta) ta.value = ''; recortar(); atualizarChat();
    st.ocupado = true; const b = $('#as-ia'); if (b) b.disabled = true;
    try {
      const sample = await window.claude.use('sample');
      if (!sample) { m.origem = 'regras'; m.partes = Assistente.responder(texto, ctx()).partes; m.texto = null; avisar('A pergunta à IA não está disponível aqui. Respondi pelas regras do simulador.'); return; }
      const prompt = 'Você é um assistente técnico de robótica educacional (Olimpíada Brasileira de Robótica, hub SPIKE Prime, sensores MATRIX). Responda em português do Brasil, de forma objetiva e prática, em até 250 palavras. Use somente os dados do projeto abaixo. Se faltar um dado, diga qual. Não invente regras oficiais da OBR: a pontuação do simulador é configurável e não é a oficial. Quando citar um número, diga de onde ele vem.\n\nDADOS DO PROJETO (resumo gerado pelo simulador):\n' + Assistente.resumoContexto(ctx()) + '\n\nPERGUNTA DA PESSOA:\n' + texto;
      const r = await sample(prompt, { cache: false, onText: ({ text }) => { m.texto = text; atualizarChat(); } });
      m.texto = (r && r.text) || m.texto; if (r && r.truncated) m.texto += '\n[resposta cortada]';
    } catch (e) {
      const cod = e && e.code;
      if (cod === 'not_granted') avisar('Sem permissão para usar a IA nesta página. Respondi pelas regras.');
      else if (cod === 'rate_limited') avisar('Muitas perguntas seguidas à IA. Tente de novo daqui a pouco. Respondi pelas regras.');
      else avisar('Não consegui falar com a IA. Respondi pelas regras.');
      m.origem = 'regras'; m.partes = Assistente.responder(texto, ctx()).partes; m.texto = null;
    } finally {
      st.ocupado = false; const b2 = $('#as-ia'); if (b2) b2.disabled = false; atualizarChat();
    }
  }

  /* ---------- relatório em texto ---------- */
  function relatorio() {
    const d = Assistente.diagnosticar(ctx()), ex = Assistente.analisarExecucoes(ctx().registros);
    const L = [PROGRAMA + ' | ' + EQUIPE, 'DIAGNÓSTICO DO PROJETO (por regras do simulador, sem IA)', 'Robô: ' + estado.robo.nome + ' | programa: ' + (estado.fonteProg === 'js' ? 'JavaScript' : estado.fonteProg === 'py' ? 'Python' : 'blocos') + ' | física: ' + estado.fisica.modo, ''];
    for (const n of ['erro', 'aviso', 'info']) {
      const l = d.filter(x => x.nivel === n);
      L.push((n === 'erro' ? 'Erros' : n === 'aviso' ? 'Atenção' : 'Informações') + ' (' + l.length + ')');
      l.forEach(x => L.push('  - [' + (NOME_AREA[x.area] || x.area) + '] ' + x.titulo + (x.texto ? ' → ' + x.texto : '')));
      L.push('');
    }
    L.push('ÚLTIMAS EXECUÇÕES SIMULADAS'); ex.linhas.forEach(x => L.push('  ' + x));
    return L.join('\n');
  }

  /* ---------- montagem da tela ---------- */
  function cartaoDiagnostico() {
    const d = Assistente.diagnosticar(ctx()), por = n => d.filter(x => x.nivel === n);
    const grupo = (titulo, lista, nivel) => lista.length ? el('div', { class: 'as-grupo', 'data-nivel': nivel }, el('h4', null, titulo + ' (' + lista.length + ')'), listaAchados(lista)) : null;
    return cartao('Diagnóstico do projeto', [
      el('div', { class: 'kpis' }, kpi('Erros', String(por('erro').length)), kpi('Atenção', String(por('aviso').length)), kpi('Informações', String(por('info').length))),
      el('p', { class: por('erro').length ? 'nota ruim' : por('aviso').length ? 'nota' : 'nota ok', id: 'as-resumo' },
        por('erro').length ? 'Há erros que impedem o robô de funcionar ou de ser testado direito.' : por('aviso').length ? 'Nenhum erro grave, mas há pontos que merecem atenção.' : 'Nenhum problema encontrado pelas verificações automáticas.'),
      grupo('Erros', por('erro'), 'erro'), grupo('Atenção', por('aviso'), 'aviso'), grupo('Informações', por('info'), 'info'),
      el('div', { class: 'linha-botoes' }, el('button', { id: 'as-atualizar', onclick: montar }, 'Rever agora'),
        el('button', { id: 'as-exportar', onclick: () => baixar('diagnostico_' + nomeArquivo() + '.txt', relatorio()) }, 'Exportar diagnóstico (texto)'),
        el('button', { id: 'as-copiar', onclick: () => copiar(relatorio()) }, 'Copiar')),
      el('p', { class: 'nota' }, 'O diagnóstico junta as verificações das abas Montar, Eletrônica, Analisador de código e Replay. Ele aponta onde olhar; as causas exatas só se confirmam testando.'),
    ].filter(Boolean), { dir: [selo('regras do simulador', 'info')] });
  }

  function cartaoConversa() {
    const ta = el('textarea', { id: 'as-pergunta', rows: 2, placeholder: 'Pergunte sobre o robô, o programa, uma execução ou um conceito de robótica', value: st.rascunho });
    ta.value = st.rascunho;
    ta.addEventListener('input', () => { st.rascunho = ta.value; });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); perguntar(ta.value); } });
    return cartao('Perguntas', [
      el('div', { class: 'as-sugestoes' }, ...SUGESTOES.map(s => el('button', { class: 'as-chip', onclick: () => perguntar(s) }, s))),
      el('div', { class: 'chat', id: 'as-chat', 'aria-live': 'polite' }),
      el('div', { class: 'as-entrada' }, ta,
        el('div', { class: 'linha-botoes' }, el('button', { id: 'as-enviar', class: 'principal', onclick: () => perguntar(ta.value) }, 'Perguntar'),
          temIA() ? el('button', { id: 'as-ia', onclick: perguntarIA, title: 'Envia um resumo do projeto e a pergunta à IA. A resposta é gerada por IA e pode conter erros.' }, 'Perguntar ao Claude (IA)') : null,
          el('button', { id: 'as-limpar', onclick: () => { st.msgs = []; atualizarChat(); } }, 'Limpar conversa'))),
      el('p', { class: 'nota' }, temIA() ? 'O botão "Perguntar" responde por regras escritas no programa. "Perguntar ao Claude" usa IA e é a única parte que envia dados do projeto para fora; a resposta vem marcada como gerada por IA.' : 'As respostas vêm de regras escritas no programa, sem IA. A pergunta à IA só existe quando a página roda dentro do Claude.'),
    ], { dir: [selo(temIA() ? 'regras + IA opcional' : 'regras', 'info')] });
  }

  function cartaoConceitos() {
    return cartao('Conceitos de robótica', [
      el('ul', { class: 'lista-sel', id: 'as-conceitos' }, ...TOPICOS.map(t => el('li', null, el('button', { 'data-topico': t.id, onclick: () => mostrarTopico(t.id) }, el('b', null, t.titulo), el('small', null, t.resumo))))),
    ], { dir: [selo(String(TOPICOS.length), 'info')] });
  }

  function montar() {
    const R = raiz(); R.textContent = '';
    R.append(el('div', { class: 'mod-pag' },
      topoMod('Assistente técnico', 'Aponta problemas no robô, no programa e nas execuções simuladas e explica conceitos de robótica. Usa os dados do projeto aberto.'),
      el('div', { class: 'grade' }, cartaoDiagnostico(), el('div', { class: 'grade-1' }, cartaoConversa(), cartaoConceitos()))));
    atualizarChat();
  }

  MODULOS.assistente = {
    iniciar() { montar(); },
    abrir() { montar(); },
    atualizar() { montar(); },
    projetoAberto() { st.msgs = []; montar(); },
  };
  return { st, montar, perguntar, mostrarTopico };
})();

TELAS.assistente = AssistenteUI;
