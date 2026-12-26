/* ===== Estatísticas do histórico de execuções (a tela Desempenho e os relatórios em PDF usam as mesmas contas). ===== */
import { Est } from '../../nucleo/matematica.js';

/* terminou o que o robô devia fazer, sem falha */
export const concluiu = r => r.origem !== 'real' && (r.resultado.fim === 'chegada' || r.resultado.fim === 'resgate' || (r.resultado.fim === 'programa' && !r.resultado.falha));

/* frase curta do desfecho de uma execução */
export function textoResultado(rec) {
  const r = rec.resultado;
  if (r.falha) return 'Falhou: ' + r.falha;
  return { chegada: 'Chegou ao fim', tempo: 'Tempo esgotado', programa: 'Programa terminou', resgate: 'Resgate completo' }[r.fim] || (rec.origem === 'real' ? 'Prova real' : 'Interrompida');
}

/* valor de uma medida numa execução; dados reais só têm pontos, tempo e falhas */
export function valorDe(r, k) {
  if (k === 'pontos') return r.resultado.pontos;
  if (k === 'tempo') return r.resultado.tempo;
  if (k === 'falhas') return r.resultado.falhas;
  if (r.origem === 'real') return null;
  return r.metricas && r.metricas[k] !== undefined && r.metricas[k] !== null ? r.metricas[k] : null;
}

export const COLUNAS_RESUMO = ['pontos', 'tempo', 'falhas', 'velMedia', 'erroRMS', 'pctForaLinha'];

/* média, desvio e quantidade de cada coluna, e quantas execuções concluíram (só para simuladas) */
export function resumoDe(lista, origem) {
  const L = lista.filter(r => r.origem === origem);
  if (!L.length) return null;
  const R = { origem, n: L.length, concluidas: origem === 'real' ? null : L.filter(concluiu).length, colunas: {} };
  for (const k of COLUNAS_RESUMO) {
    const v = L.map(r => valorDe(r, k)).filter(x => x !== null);
    R.colunas[k] = { n: v.length, media: v.length ? Est.media(v) : null, desvio: v.length > 1 ? Est.desvio(v) : null };
  }
  return R;
}

/* agrupa as execuções por um critério (pista ou programa) e resume cada grupo */
export function porGrupo(lista, chave) {
  const grupos = new Map();
  for (const r of lista) { const g = chave(r); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(r); }
  return [...grupos].map(([nome, L]) => {
    const fim = L.filter(concluiu), pts = L.map(r => r.resultado.pontos);
    return { nome, n: L.length, concluidas: fim.length, pontosMedia: Est.media(pts), pontosMax: Est.max(pts), melhorTempo: fim.length ? Est.min(fim.map(r => r.resultado.tempo)) : null };
  }).sort((a, b) => b.n - a.n);
}
