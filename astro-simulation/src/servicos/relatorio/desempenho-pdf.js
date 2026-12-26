/* ===== Relatório de desempenho em PDF: simulado e real em seções separadas, com gráficos e a lista das execuções. ===== */
import { EQUIPE, PROGRAMA } from '../../nucleo/identidade.js';
import { Est } from '../../nucleo/matematica.js';
import { METRICAS_COMPARACAO } from '../analise/comparacao.js';
import { COLUNAS_RESUMO, concluiu, porGrupo, resumoDe, textoResultado, valorDe } from '../analise/estatisticas.js';
import { problemasDe, quebraPontos } from '../analise/problemas.js';
import { colunas } from '../analise/registro.js';
import { COR, Documento, dataHora, formatoNumero as num } from './documento.js';

const CONTEXTOS = { pista: 'Pista', competicao: 'Competição', diagnostico: 'Diagnóstico', real: 'Prova real', academia: 'Academia' };
const pontos = r => r.resultado.pontos + (r.resultado.pontosMax ? ' / ' + r.resultado.pontosMax : '');
const ROTULO = { pontos: ['Pontos', 0], tempo: ['Tempo (s)', 1], falhas: ['Falhas', 0], velMedia: ['Velocidade média em movimento (cm/s)', 1], erroRMS: ['Erro de linha RMS (cm)', 2], pctForaLinha: ['Tempo fora da linha (%)', 1] };

/* programas com o mesmo nome e conteúdo diferente viram "versão 1", "versão 2"... pela ordem em que aparecem (todo programa em blocos se chama igual) */
function rotuloDoPrograma(L) {
  const versoes = new Map();
  for (const r of L) {
    const a = r.programa.assinatura; if (!a) continue;
    const l = versoes.get(r.programa.nome) || [];
    if (!l.includes(a)) l.push(a);
    versoes.set(r.programa.nome, l);
  }
  return r => { const l = versoes.get(r.programa.nome); return l && l.length > 1 && r.programa.assinatura ? `${r.programa.nome} (versão ${l.indexOf(r.programa.assinatura) + 1})` : r.programa.nome; };
}

/* uma linha de média, desvio, mínimo e máximo por medida */
function tabelaMedidas(doc, L) {
  const linhas = COLUNAS_RESUMO.map(k => {
    const v = L.map(r => valorDe(r, k)).filter(x => x !== null);
    if (!v.length) return null;
    const [rot, c] = ROTULO[k];
    return [rot, String(v.length), num(Est.media(v), c), v.length > 1 ? num(Est.desvio(v), c) : '—', num(Est.min(v), c), num(Est.max(v), c)];
  }).filter(Boolean);
  doc.tabela([{ t: 'Medida', w: 4 }, { t: 'Execuções', w: 1.2, al: 'd' }, { t: 'Média', w: 1.2, al: 'd' }, { t: 'Desvio', w: 1.2, al: 'd' }, { t: 'Mínimo', w: 1.2, al: 'd' }, { t: 'Máximo', w: 1.2, al: 'd' }], linhas);
}

function secaoSimulada(doc, L) {
  doc.secao('1. Dados simulados');
  if (!L.length) { doc.paragrafo('Nenhuma execução simulada com estes filtros.'); return; }
  const R = resumoDe(L, 'simulado'), pts = R.colunas.pontos, fim = L.filter(concluiu);
  doc.kpis([
    { rot: 'Execuções', val: String(R.n) },
    { rot: 'Concluídas sem falha', val: num(R.concluidas / R.n * 100, 0) + '%', nota: R.concluidas + ' de ' + R.n },
    { rot: 'Pontos (média)', val: num(pts.media, 1), nota: pts.desvio !== null ? '± ' + num(pts.desvio, 1) : '' },
    { rot: 'Melhor pontuação', val: String(Est.max(L.map(r => r.resultado.pontos))) },
    { rot: 'Melhor tempo (concluídas)', val: fim.length ? num(Est.min(fim.map(r => r.resultado.tempo)), 1) + ' s' : '—' },
    { rot: 'Tempo médio', val: num(R.colunas.tempo.media, 1) + ' s' },
    { rot: 'Falhas (total)', val: String(L.reduce((s, r) => s + r.resultado.falhas, 0)) },
    { rot: 'Com trilha gravada', val: String(L.filter(r => r.amostras && r.amostras.length > 3).length) },
  ]);
  doc.subsecao('Medidas de todas as execuções');
  tabelaMedidas(doc, L);
  const ult = L.slice(-30);
  doc.graficoBarras({ titulo: 'Pontos por execução' + (L.length > 30 ? ' (últimas 30)' : ''), yTitulo: 'pontos', itens: ult.map((r, i) => ({ rotulo: String(L.length - ult.length + i + 1), valor: r.resultado.pontos, cor: concluiu(r) ? COR.ok : '#1f5fbf' })) });
  doc.paragrafo('Barras verdes: execução concluída sem falha. Barras azuis: a execução não chegou ao fim ou falhou. O número embaixo é a ordem da execução no histórico filtrado.', { tam: 8, cor: COR.suave });
  if (L.length > 1) doc.graficoLinhas({ titulo: 'Tempo de cada execução', xTitulo: 'execução nº', yTitulo: 's', yMin: 0, xInteiro: true, series: [{ nome: 'tempo (s)', dados: L.map((r, i) => [i + 1, r.resultado.tempo]), cor: '#1f5fbf' }] });
  const nomePrograma = rotuloDoPrograma(L), pistas = porGrupo(L, r => r.pista.nome), progs = porGrupo(L, nomePrograma);
  const tg = g => g.map(x => [x.nome, String(x.n), String(x.concluidas), num(x.pontosMedia, 1), String(x.pontosMax), x.melhorTempo === null ? '—' : num(x.melhorTempo, 1)]);
  const cab = rot => [{ t: rot, w: 4 }, { t: 'Execuções', w: 1.3, al: 'd' }, { t: 'Concluídas', w: 1.4, al: 'd' }, { t: 'Pontos (média)', w: 1.6, al: 'd' }, { t: 'Melhor', w: 1.1, al: 'd' }, { t: 'Melhor tempo (s)', w: 1.8, al: 'd' }];
  doc.subsecao('Por pista'); doc.tabela(cab('Pista'), tg(pistas));
  if (progs.length > 1) { doc.subsecao('Por programa'); doc.tabela(cab('Programa'), tg(progs)); doc.paragrafo('Programas com o mesmo nome e conteúdo diferente aparecem como versões, numeradas pela ordem em que apareceram no histórico.', { tam: 8, cor: COR.suave }); }
  doc.subsecao('Histórico das execuções simuladas');
  const rec = L.slice().reverse(), mostra = rec.slice(0, 40);
  doc.tabela([{ t: 'Data', w: 2.1 }, { t: 'Contexto', w: 1.6 }, { t: 'Pista', w: 2.2 }, { t: 'Programa', w: 2.2 }, { t: 'Resultado', w: 2.5 }, { t: 'Pontos', w: 1.1, al: 'd' }, { t: 'Tempo', w: 1, al: 'd' }, { t: 'Falhas', w: 0.9, al: 'd' }, { t: 'Erro RMS', w: 1.2, al: 'd' }],
    mostra.map(r => [dataHora(r.quando), CONTEXTOS[r.contexto] || r.contexto, r.pista.nome, nomePrograma(r), textoResultado(r), String(r.resultado.pontos), num(r.resultado.tempo, 1), String(r.resultado.falhas), num(valorDe(r, 'erroRMS'), 2)]), { tam: 7.5 });
  if (rec.length > mostra.length) doc.paragrafo('Mostradas as 40 execuções mais recentes de ' + rec.length + '. A tabela completa está no CSV da aba Desempenho.', { tam: 8, cor: COR.suave });
}

function secaoReal(doc, L, sim) {
  doc.secao('2. Provas reais (importadas por você)');
  if (!L.length) { doc.paragrafo('Nenhum resultado real com estes filtros. Para comparar o simulador com a prova de verdade, importe na aba Desempenho um CSV com data, prova, tempo_s, pontos, falhas e observacao.'); return; }
  const R = resumoDe(L, 'real');
  doc.aviso('Estes números foram digitados ou importados por você: o programa não mediu nada no robô de verdade. Eles não têm trilha nem medidas de movimento e nunca são somados aos dados simulados.', COR.ok);
  doc.kpis([
    { rot: 'Provas reais', val: String(R.n) }, { rot: 'Pontos (média)', val: num(R.colunas.pontos.media, 1), nota: R.colunas.pontos.desvio !== null ? '± ' + num(R.colunas.pontos.desvio, 1) : '' },
    { rot: 'Melhor pontuação', val: String(Est.max(L.map(r => r.resultado.pontos))) }, { rot: 'Tempo médio', val: num(R.colunas.tempo.media, 1) + ' s' },
  ]);
  doc.graficoBarras({ titulo: 'Pontos por prova real', yTitulo: 'pontos', itens: L.slice(-30).map((r, i) => ({ rotulo: String(i + 1), valor: r.resultado.pontos, cor: COR.ok })) });
  doc.tabela([{ t: 'Data', w: 2.1 }, { t: 'Prova', w: 3 }, { t: 'Pontos', w: 1, al: 'd' }, { t: 'Tempo (s)', w: 1.2, al: 'd' }, { t: 'Falhas', w: 0.9, al: 'd' }, { t: 'Observação', w: 4 }],
    L.slice().reverse().map(r => [dataHora(r.quando), r.rotulo || r.pista.nome, String(r.resultado.pontos), num(r.resultado.tempo, 1), String(r.resultado.falhas), r.nota || '']), { tam: 7.5 });
  if (sim.length) {
    const ms = Est.media(sim.map(r => r.resultado.pontos)), mr = Est.media(L.map(r => r.resultado.pontos));
    doc.paragrafo(`Média de pontos: ${num(ms, 1)} nas execuções simuladas e ${num(mr, 1)} nas provas reais (diferença de ${num(mr - ms, 1)}). Serve só como ideia: as provas podem ter sido em pistas, regras e dias diferentes, e a simulação não reproduz piso, bateria nem iluminação.`, { tam: 8.5, cor: COR.suave });
  }
}

/* detalhes de uma execução simulada escolhida pelo usuário */
function secaoDestaque(doc, r) {
  doc.secao('3. Execução em destaque');
  doc.paragrafo(`${dataHora(r.quando)} · ${CONTEXTOS[r.contexto] || r.contexto} · robô "${r.robo.nome}" · pista "${r.pista.nome}" · programa "${r.programa.nome}"${r.fisica ? ' · física ' + r.fisica.modo : ''}${r.ruido ? ' · ruído nos sensores ligado' : ''}.`, { tam: 9 });
  doc.kpis([{ rot: 'Resultado', val: textoResultado(r) }, { rot: 'Pontos', val: pontos(r) }, { rot: 'Tempo', val: num(r.resultado.tempo, 1) + ' s' }, { rot: 'Falhas', val: String(r.resultado.falhas) }], 4);
  const q = quebraPontos(r);
  doc.paragrafo(`Origem dos pontos: ladrilhos ${q.ladrilhos} · checkpoints ${q.checkpoints} · chegada ${q.chegada} · vítimas ${q.vitimas}${q.multiplicadores ? ' · multiplicadores +' + q.multiplicadores : ''} · descontos ${q.penalidades}.`, { tam: 9 });
  const ms = METRICAS_COMPARACAO.filter(([k]) => valorDe(r, k) !== null && k !== 'pontos' && k !== 'tempo').map(([k, rot, c]) => [rot, num(valorDe(r, k), c)]);
  if (ms.length) { doc.subsecao('Medidas do percurso'); doc.tabela([{ t: 'Medida', w: 5 }, { t: 'Valor', w: 1.5, al: 'd' }], ms); }
  const P = problemasDe(r);
  doc.subsecao('Observações do analisador');
  doc.lista(P.length ? P.map(p => `[${p.nivel}] ${p.t !== undefined && p.t !== null ? num(p.t, 1) + ' s · ' : ''}${p.texto}${p.dica ? ' Dica: ' + p.dica : ''}`) : ['Nenhum problema encontrado.'], { tam: 8.5 });
  if (r.amostras && r.amostras.length > 3) {
    const C = colunas(r), f = fn => r.amostras.map(a => [a[C.t], fn(a)]);
    const marcas = P.filter(p => p.nivel !== 'info' && p.t !== undefined && p.t !== null).map(p => ({ x: p.t }));
    doc.graficoLinhas({ titulo: 'Velocidade média das rodas', xTitulo: 'tempo (s)', yTitulo: 'cm/s', series: [{ nome: 'velocidade (cm/s)', dados: f(a => (a[C.vl] + a[C.vr]) / 2), cor: '#1f5fbf' }], marcas });
    if (C.erro !== undefined) doc.graficoLinhas({ titulo: 'Distância do sensor à linha', xTitulo: 'tempo (s)', yTitulo: 'cm', yMin: 0, series: [{ nome: 'erro (cm)', dados: f(a => a[C.erro]), cor: '#c2570a' }], marcas });
    if (marcas.length) doc.paragrafo('Linhas vermelhas tracejadas: instantes em que o analisador achou um problema.', { tam: 8, cor: COR.suave });
    doc.graficoTrajetoria({ titulo: 'Trajetória na pista', pista: r.pista.snap, trilhas: [{ pts: r.amostras.map(a => [a[C.x], a[C.y]]), nome: 'trajetória do robô', cor: '#c2570a' }] });
  } else doc.paragrafo('Esta execução não guardou a trilha: só as execuções mais recentes guardam a trilha completa.', { tam: 8.5, cor: COR.suave });
}

/* lista: execuções já filtradas, da mais antiga para a mais nova; filtros: linhas de texto; destaque: execução simulada opcional */
export function relatorioDesempenhoPDF({ lista, filtros = [], destaque = null, geradoEm = new Date() }) {
  const sim = lista.filter(r => r.origem !== 'real'), real = lista.filter(r => r.origem === 'real');
  const doc = new Documento({ titulo: 'Relatório de desempenho', autor: EQUIPE, criador: PROGRAMA, rodape: PROGRAMA + ' · ' + EQUIPE });
  doc.capa('Relatório de desempenho', PROGRAMA + ' · ' + EQUIPE, ['Gerado em ' + dataHora(geradoEm.toISOString()), 'Filtros: ' + (filtros.length ? filtros.join(' · ') : 'nenhum (todo o histórico)'), `${sim.length} execução(ões) simulada(s) e ${real.length} resultado(s) real(is)`]);
  doc.aviso('Como ler: dados SIMULADOS vêm do simulador, que usa física simplificada e não reproduz piso, bateria, iluminação nem o atrito real. Dados REAIS são resultados de provas que você mesmo informou. Cada tipo tem a sua seção e os dois nunca são misturados. Passar na simulação não garante o mesmo resultado no robô de verdade.');
  secaoSimulada(doc, sim);
  secaoReal(doc, real, sim);
  if (destaque && destaque.origem !== 'real') secaoDestaque(doc, destaque);
  return doc.fechar();
}
