/* ===== Assistente técnico: diagnóstico do projeto e respostas por regras. ===== */
import { checklist } from '../../dominio/robo/checklist.js';
import { analisar } from '../../dominio/robo/geometria.js';
import { norm } from '../../nucleo/texto.js';
import { problemasDe } from '../analise/problemas.js';
import { CAUSAS, TOPICOS } from './topicos.js';
import { Codigo } from '../codigo/index.js';
import { verificarEletrica } from '../eletronica/verificacao.js';

export const Assistente = (() => {
  const nivelOrd = { erro: 0, aviso: 1, info: 2 };
  const ordenar = l => l.sort((a, b) => nivelOrd[a.nivel] - nivelOrd[b.nivel]);

  /* ---------- diagnóstico do projeto ---------- */
  function diagnosticar(ctx) {
    const A = [], add = (nivel, area, titulo, texto, extra) => A.push(Object.assign({ nivel, area, titulo, texto, dica: '' }, extra || {}));
    const robo = ctx.robo;
    // montagem
    for (const q of checklist(robo)) if (!q.ok) {
      const t = norm(q.texto);
      const topico = /rampa/.test(t) ? 'rampa' : /apoio/.test(t) ? 'estabilidade' : /porta/.test(t) ? 'matrix' : /distancia/.test(t) ? 'ultrassonico' : /cor/.test(t) ? 'verde' : /linha/.test(t) ? 'calibracao' : /largura/.test(t) ? 'resgate' : null;
      add(q.grave ? 'erro' : 'aviso', 'montar', q.texto, q.dica, { topico, aba: 'montar' });
    }
    // eletrônica
    try {
      for (const i of verificarEletrica(robo, ctx.programa).itens) if (i.nivel === 'erro' || i.nivel === 'aviso') add(i.nivel, 'eletronica', i.titulo, i.texto + (i.dica ? ' ' + i.dica : ''), { topico: 'matrix', aba: 'eletronica' });
    } catch (e) { /* sem esquema */ }
    // programa
    const tipo = ctx.fonteProg === 'js' || ctx.fonteProg === 'py' ? ctx.fonteProg : 'blocos', fonte = tipo === 'js' ? ctx.academia.js : tipo === 'py' ? ctx.academia.py : ctx.programa;
    const vazio = tipo !== 'blocos' ? !String(fonte).trim() : !(fonte.main.length || fonte.funcs.some(f => f.b.length));
    if (vazio) add('aviso', 'programa', 'O programa atual está vazio', 'Sem programa o robô não se move nas simulações. Escreva um ou carregue um exemplo.', { aba: tipo === 'blocos' ? 'programar' : 'academia' });
    else {
      const a = Codigo.analisar(tipo, fonte, robo);
      a.filter(p => p.nivel !== 'info').slice(0, 6).forEach(p => add(p.nivel, 'programa', (p.linha ? 'Linha ' + p.linha + ': ' : p.onde ? '"' + p.onde + '": ' : '') + p.texto, p.dica, { aba: 'codigo' }));
      const nInfo = a.filter(p => p.nivel === 'info').length + Codigo.otimizar(tipo, fonte, robo).length;
      if (nInfo) add('info', 'programa', nInfo + ' sugestão(ões) de melhoria no código', 'Veja a lista completa no Analisador de código.', { aba: 'codigo' });
    }
    // execuções simuladas recentes
    const recs = (ctx.registros || []).filter(r => r.origem !== 'real').slice(-8);
    if (recs.length) {
      const falhas = {};
      recs.forEach(r => { if (r.resultado.falha) falhas[r.resultado.falha] = (falhas[r.resultado.falha] || 0) + 1; });
      for (const [causa, n] of Object.entries(falhas)) {
        const c = CAUSAS.find(([re]) => re.test(norm(causa))), top = c ? c[1][0] : null;
        add('erro', 'execucoes', n + ' de ' + recs.length + ' execuções recentes falharam: o robô ' + causa, 'Veja as dicas do tópico e abra a execução no Replay para achar o instante.', { topico: top, aba: 'replay' });
      }
      const ult = recs[recs.length - 1];
      for (const p of problemasDe(ult)) if (p.nivel !== 'info' && !(ult.resultado.falha && p.nivel === 'erro')) {
        const top = /balan/.test(norm(p.texto)) ? 'proporcional' : /fora da linha/.test(norm(p.texto)) ? 'proporcional' : /tracao|patin|derrap/.test(norm(p.texto)) ? 'atrito' : /colis/.test(norm(p.texto)) ? 'obstaculo' : null;
        add(p.nivel, 'execucoes', 'Última execução: ' + p.texto, p.dica || '', { topico: top, aba: 'replay', execucao: ult.id, t: p.t });
      }
    } else add('info', 'execucoes', 'Ainda não há execuções simuladas', 'Rode o robô na aba Pista, na Competição ou em um desafio da Academia para o assistente analisar o comportamento.', { aba: 'pista' });
    // condições da simulação
    const f = ctx.fisica || {};
    if (f.difMotores) add('info', 'simulacao', 'A simulação tem diferença entre motores de ' + f.difMotores + '%', 'O robô puxa para um lado de propósito. Zere em Diagnóstico para ver o comportamento ideal.', { aba: 'diagnostico' });
    if (f.derivaGiro) add('info', 'simulacao', 'A simulação tem deriva de giroscópio de ' + f.derivaGiro + '°/min', 'Curvas por giroscópio acumulam erro.', { topico: 'giroscopio', aba: 'diagnostico' });
    return ordenar(A);
  }

  /* ---------- análise das últimas execuções ---------- */
  function analisarExecucoes(registros) {
    const recs = (registros || []).filter(r => r.origem !== 'real').slice(-5);
    if (!recs.length) return { vazio: true, linhas: ['Ainda não há execuções simuladas para analisar. Rode o robô na aba Pista, na Competição ou em um desafio da Academia.'], achados: [] };
    const linhas = [], achados = [];
    const ult = recs[recs.length - 1], M = ult.metricas || {}, r = ult.resultado;
    linhas.push('Última execução (' + ult.pista.nome + ', programa em ' + ult.programa.tipo + '): ' + (r.falha ? 'falhou, o robô ' + r.falha : r.fim === 'chegada' ? 'chegou ao fim' : r.fim === 'resgate' ? 'resgate completo' : r.fim === 'programa' ? 'o programa terminou' : 'tempo esgotado') + ' em ' + r.tempo.toFixed(1).replace('.', ',') + ' s, com ' + r.pontos + (r.pontosMax ? ' de ' + r.pontosMax : '') + ' pontos.');
    if (!M.semTraco && M.velMedia !== undefined) linhas.push('Velocidade média ' + M.velMedia.toFixed(1).replace('.', ',') + ' cm/s (máxima ' + M.velMax.toFixed(1).replace('.', ',') + '), fora da linha em ' + M.pctForaLinha.toFixed(0) + '% do tempo, erro de linha RMS de ' + M.erroRMS.toFixed(2).replace('.', ',') + ' cm e ' + M.oscilacoes.toFixed(1).replace('.', ',') + ' correções por segundo.');
    if (recs.length > 1) {
      const ok = recs.filter(q => !q.resultado.falha).length, ts = recs.filter(q => !q.resultado.falha).map(q => q.resultado.tempo);
      linhas.push(recs.length + ' execuções recentes: ' + ok + ' sem falha' + (ts.length > 1 ? ', tempo de ' + Math.min(...ts).toFixed(1).replace('.', ',') + ' a ' + Math.max(...ts).toFixed(1).replace('.', ',') + ' s' : '') + '.');
      if (ts.length > 2 && Math.max(...ts) - Math.min(...ts) > 3) achados.push({ nivel: 'aviso', titulo: 'O tempo varia bastante entre execuções', texto: 'Diferença de ' + (Math.max(...ts) - Math.min(...ts)).toFixed(1).replace('.', ',') + ' s entre a mais rápida e a mais lenta: o programa reage ao ruído dos sensores.', topico: 'calibracao' });
    }
    for (const p of problemasDe(ult)) {
      const c = CAUSAS.find(([re]) => re.test(norm(p.texto)));
      achados.push({ nivel: p.nivel, titulo: p.texto, texto: p.dica || '', topico: c ? c[1][0] : /balan/.test(norm(p.texto)) ? 'proporcional' : /fora da linha/.test(norm(p.texto)) ? 'proporcional' : /patin|tracao|derrap/.test(norm(p.texto)) ? 'atrito' : null, execucao: ult.id, t: p.t });
    }
    return { vazio: false, linhas, achados: ordenar(achados), execucao: ult.id };
  }

  /* ---------- busca de tópicos ---------- */
  function buscar(pergunta, limite = 3) {
    const q = ' ' + norm(pergunta).replace(/[^a-z0-9²\- ]/g, ' ') + ' ';
    const pontos = TOPICOS.map(t => {
      let s = 0;
      for (const p of t.palavras) { const k = norm(p); if (q.includes(k)) s += k.length >= 6 ? 3 : 2; }
      for (const w of norm(t.titulo).split(/\W+/)) if (w.length > 4 && q.includes(' ' + w)) s += 1;
      return [t, s];
    }).filter(([, s]) => s >= 2).sort((a, b) => b[1] - a[1]);
    return pontos.slice(0, limite).map(([t]) => t);
  }

  /* ---------- responder ---------- */
  function responder(pergunta, ctx) {
    const q = norm(pergunta), partes = [], resp = { fonte: 'regras', partes };
    const quer = re => re.test(q);
    let usou = false;
    if (quer(/(analis|avali|resum|como foi|o que (houve|aconteceu)|por que (falhou|errou)).*(execuc|resultado|prova|corrida|rodada|teste|simulac)|(execuc|resultado|prova|rodada).*(analis|avali)/)) {
      const a = analisarExecucoes(ctx.registros); usou = true;
      a.linhas.forEach(l => partes.push({ t: 'p', texto: l }));
      if (a.achados.length) partes.push({ t: 'achados', lista: a.achados });
    }
    if (quer(/(analis|revis|confer|verific|avali|melhor).*(algoritmo|programa|codigo|bloco|logica)/)) {
      usou = true;
      const d = diagnosticar(ctx).filter(x => x.area === 'programa');
      partes.push({ t: 'p', texto: d.length ? 'Pontos do seu programa atual (' + (ctx.fonteProg === 'js' ? 'JavaScript' : ctx.fonteProg === 'py' ? 'Python' : 'blocos') + '):' : 'Não encontrei problemas no programa atual pelas verificações do Analisador de código.' });
      if (d.length) partes.push({ t: 'achados', lista: d });
    }
    if (quer(/(analis|revis|confer|verific|avali).*(robo|montagem|chassi|sensor|eletric|ligac)|(robo|montagem).*(problema|errado|ok)/)) {
      usou = true;
      const d = diagnosticar(ctx).filter(x => x.area === 'montar' || x.area === 'eletronica');
      partes.push({ t: 'p', texto: d.length ? 'Pontos da montagem e da eletrônica:' : 'A montagem e a eletrônica passaram em todas as verificações do checklist.' });
      if (d.length) partes.push({ t: 'achados', lista: d });
    }
    if (!usou && quer(/\b(problema|problemas|erro|errado|diagnost|ajuda|o que melhorar|melhorias?|sugest)/) && !buscar(pergunta, 1).length) {
      usou = true;
      const d = diagnosticar(ctx).filter(x => x.nivel !== 'info').slice(0, 8);
      partes.push({ t: 'p', texto: d.length ? 'Estes são os principais pontos que encontrei no projeto, em ordem de gravidade:' : 'Não encontrei problemas graves no robô, no programa nem nas execuções recentes.' });
      if (d.length) partes.push({ t: 'achados', lista: d });
    }
    const tops = buscar(pergunta);
    if (tops.length) { for (const t of tops) partes.push({ t: 'topico', id: t.id }); }
    else if (!usou) {
      partes.push({ t: 'p', texto: 'Não achei esse assunto na base de conceitos do assistente. Tente com outras palavras, escolha um tema na lista ao lado, ou peça: "analise minha última execução", "analise meu programa" ou "analise meu robô".' });
      partes.push({ t: 'lista', itens: TOPICOS.map(t => t.titulo) });
    }
    return resp;
  }

  /* resumo curto do projeto, usado só quando a pessoa pede uma resposta gerada por IA */
  function resumoContexto(ctx) {
    const g = analisar(ctx.robo), L = [];
    L.push('Robô "' + ctx.robo.nome + '": largura ' + g.largura.toFixed(1) + ' cm, bitola ' + g.bitola.toFixed(1) + ' cm, rodas de ' + g.diam.toFixed(1) + ' cm, velocidade máxima ' + g.vmax.toFixed(1) + ' cm/s, ' + g.nLinha + ' sensor(es) de linha, ' + Object.keys(g.cor).length + ' de cor, ' + Object.keys(g.ultra).length + ' de distância, garra: ' + (ctx.robo.pecas.some(p => p.tipo === 'garra') ? 'sim' : 'não') + '.');
    L.push('Física do simulador: ' + ctx.fisica.modo + '. Regras: tempo ' + ctx.regras.tempoMax + ' s.');
    const d = diagnosticar(ctx).filter(x => x.nivel !== 'info').slice(0, 8);
    if (d.length) L.push('Achados das verificações automáticas:\n' + d.map(x => '- [' + x.nivel + '] ' + x.titulo + (x.texto ? ' — ' + x.texto : '')).join('\n'));
    const ex = analisarExecucoes(ctx.registros);
    if (!ex.vazio) L.push('Últimas execuções simuladas:\n' + ex.linhas.map(x => '- ' + x).join('\n'));
    if (ctx.fonteProg === 'js' && ctx.academia.js.trim()) L.push('Código JavaScript do programa:\n' + ctx.academia.js.slice(0, 3500));
    else if (ctx.fonteProg === 'py' && ctx.academia.py.trim()) L.push('Código Python do programa:\n' + ctx.academia.py.slice(0, 3500));
    else if (ctx.fonteProg !== 'js' && ctx.fonteProg !== 'py') L.push('O programa é em blocos (' + ctx.programa.main.length + ' blocos no principal, ' + ctx.programa.funcs.length + ' função(ões)).');
    return L.join('\n\n');
  }

  return { diagnosticar, analisarExecucoes, buscar, responder, resumoContexto };
})();
