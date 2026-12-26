/* ===== Relatório em PDF da comparação lado a lado de duas execuções. ===== */
import { EQUIPE, PROGRAMA } from '../../nucleo/identidade.js';
import { compararExecucoes } from '../analise/comparacao.js';
import { textoResultado } from '../analise/estatisticas.js';
import { colunas } from '../analise/registro.js';
import { COR, Documento, dataHora, formatoNumero as num } from './documento.js';

const COR_A = '#c2570a', COR_B = '#1f5fbf';
const sinal = (d, c) => d === null || d === undefined ? '—' : (d > 1e-9 ? '+' : d < -1e-9 ? '-' : '') + num(Math.abs(d), c);
const descricao = r => `${dataHora(r.quando)} · ${r.pista.nome} · robô "${r.robo.nome}" · programa "${r.programa.nome}" · ${textoResultado(r)} · ${r.resultado.pontos} pts · ${num(r.resultado.tempo, 1)} s`;

export function relatorioComparacaoPDF(a, b, geradoEm = new Date()) {
  const cmp = compararExecucoes(a, b);
  const doc = new Documento({ titulo: 'Comparação de execuções', autor: EQUIPE, criador: PROGRAMA, rodape: PROGRAMA + ' · ' + EQUIPE });
  doc.capa('Comparação de duas execuções', PROGRAMA + ' · ' + EQUIPE, ['Gerado em ' + dataHora(geradoEm.toISOString()), 'A: ' + descricao(a), 'B: ' + descricao(b)]);
  doc.aviso('As duas execuções são SIMULADAS. Elas rodam no mesmo relógio (segundos desde a largada) e a mais curta fica parada na posição final quando termina. ' + (cmp.comparavel ? 'Pista e regras são as mesmas, então os pontos e as falhas podem ser comparados.' : 'Pista ou regras são diferentes: os valores aparecem, mas o relatório não aponta qual execução é melhor.'));

  doc.secao('Resumo');
  const k = [{ rot: 'Pontos', val: `${a.resultado.pontos} / ${b.resultado.pontos}`, nota: 'A / B' }, { rot: 'Tempo', val: `${num(a.resultado.tempo, 1)} / ${num(b.resultado.tempo, 1)} s`, nota: 'A / B' }];
  if (cmp.mesmaPista && cmp.comTraco) k.push({ rot: 'Separam-se em', val: cmp.divergencia ? num(cmp.divergencia.t, 1) + ' s' : 'nunca', nota: 'limite de ' + cmp.limiar + ' cm' }, { rot: 'Afastamento máximo', val: num(cmp.distMax.valor, 1) + ' cm', nota: 'aos ' + num(cmp.distMax.t, 1) + ' s' });
  doc.kpis(k);
  if (cmp.divergencia) {
    const d = cmp.divergencia, bl = x => x ? '"' + x + '"' : 'sem bloco registrado';
    doc.paragrafo(`Aos ${num(d.t, 1)} s os dois robôs ficam ${num(d.distancia, 1)} cm afastados.` + (d.blocoA || d.blocoB ? ` Nesse instante A estava em ${bl(d.blocoA)} e B em ${bl(d.blocoB)}.` : ''));
  } else if (cmp.mesmaPista && cmp.comTraco) doc.paragrafo('Os dois robôs nunca passaram de ' + cmp.limiar + ' cm de distância entre si: as trajetórias são praticamente iguais.');
  else if (!cmp.mesmaPista) doc.paragrafo('Pistas diferentes: não há distância entre os robôs nem trajetórias sobrepostas.');

  doc.secao('O que mudou entre as duas');
  if (cmp.diferencas.length) doc.tabela([{ t: 'Item', w: 3 }, { t: 'A', w: 2.4 }, { t: 'B', w: 2.4 }, { t: 'Observação', w: 3.6 }], cmp.diferencas.map(d => [d.rotulo, d.a, d.b, d.nota]));
  else doc.paragrafo('Pela configuração gravada, as duas usaram o mesmo robô, a mesma pista, o mesmo programa, a mesma física e as mesmas regras.');

  doc.secao('Medidas');
  doc.tabela([{ t: 'Medida', w: 5 }, { t: 'A', w: 1.4, al: 'd' }, { t: 'B', w: 1.4, al: 'd' }, { t: 'B - A', w: 1.4, al: 'd' }, { t: 'Melhor', w: 1.2, al: 'c' }],
    cmp.metricas.filter(m => m.a !== null || m.b !== null).map(m => [m.rotulo, num(m.a, m.casas), num(m.b, m.casas), sinal(m.delta, m.casas), m.melhor ? m.melhor.toUpperCase() : m.delta === 0 ? 'igual' : '—']));
  doc.paragrafo(!cmp.comparavel ? 'Pista ou regras diferentes: "Melhor" não é indicado.' : cmp.mesmoDesfecho ? '"Melhor": mais pontos, menos falhas, colisões, tempo e desvios da linha.' : '"Melhor" só aparece em pontos, falhas, colisões e reposições: as duas terminaram de jeitos diferentes, então tempo e qualidade do percurso não são comparáveis.', { tam: 8, cor: COR.suave });

  if (cmp.eventos.length) {
    doc.secao('Eventos por tipo');
    doc.tabela([{ t: 'Tipo', w: 3 }, { t: 'A: vezes', w: 1.4, al: 'd' }, { t: 'A: primeira (s)', w: 1.8, al: 'd' }, { t: 'B: vezes', w: 1.4, al: 'd' }, { t: 'B: primeira (s)', w: 1.8, al: 'd' }],
      cmp.eventos.map(e => [e.tipo, String(e.nA), num(e.primeiroA, 1), String(e.nB), num(e.primeiroB, 1)]));
  }

  if (cmp.comTraco) {
    doc.secao('Gráficos');
    const CA = colunas(a), CB = colunas(b), serie = (r, C, f) => r.amostras.map(q => [q[C.t], f(q, C)]);
    const marcas = cmp.divergencia ? [{ x: cmp.divergencia.t }] : [];
    doc.graficoLinhas({ titulo: 'Velocidade média das rodas (cm/s)', xTitulo: 'tempo (s)', yTitulo: 'cm/s', marcas, series: [{ nome: 'A', dados: serie(a, CA, (q, C) => (q[C.vl] + q[C.vr]) / 2), cor: COR_A }, { nome: 'B (tracejada)', dados: serie(b, CB, (q, C) => (q[C.vl] + q[C.vr]) / 2), cor: COR_B, tracejado: true }] });
    if (CA.erro !== undefined && CB.erro !== undefined) doc.graficoLinhas({ titulo: 'Distância do sensor à linha (cm)', xTitulo: 'tempo (s)', yTitulo: 'cm', yMin: 0, marcas, series: [{ nome: 'A', dados: serie(a, CA, (q, C) => q[C.erro]), cor: COR_A }, { nome: 'B (tracejada)', dados: serie(b, CB, (q, C) => q[C.erro]), cor: COR_B, tracejado: true }] });
    if (cmp.distancia) doc.graficoLinhas({ titulo: 'Distância entre os dois robôs (cm)', xTitulo: 'tempo (s)', yTitulo: 'cm', yMin: 0, marcas, faixas: [{ y0: 0, y1: cmp.limiar, cor: '#dff2e7' }], series: [{ nome: 'distância entre A e B', dados: cmp.distancia, cor: '#16191d' }] });
    if (marcas.length) doc.paragrafo('Linha vermelha tracejada: onde as trajetórias se separam' + (cmp.distancia ? '. Faixa verde: dentro do limite de ' + cmp.limiar + ' cm.' : '.'), { tam: 8, cor: COR.suave });
    if (cmp.mesmaPista) doc.graficoTrajetoria({ titulo: 'Trajetórias sobrepostas', pista: a.pista.snap, trilhas: [{ pts: a.amostras.map(q => [q[CA.x], q[CA.y]]), nome: 'A', cor: COR_A }, { pts: b.amostras.map(q => [q[CB.x], q[CB.y]]), nome: 'B (tracejada)', cor: COR_B, tracejado: true }] });
  }
  return doc.fechar();
}
