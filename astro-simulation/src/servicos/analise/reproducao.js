/* ===== Reprodução de uma execução gravada: um Sim montado com o robô e a pista guardados, posto em qualquer instante. ===== */
import { clonar } from '../../nucleo/matematica.js';
import { Sim } from '../../simulacao/sim.js';
import { colunas } from './registro.js';
import { hidratarPista } from './anexos.js';

/* só execuções simuladas com amostras gravadas podem ser reproduzidas */
export const temTraco = r => !!(r && r.amostras && r.amostras.length > 3 && r.canais && r.canais.length);

/* leitura interpolada das amostras gravadas: não precisa do Sim, serve também para comparar execuções */
export function criarInterpolador(rec) {
  const C = colunas(rec), A = rec.amostras, tmax = A[A.length - 1][C.t];
  /* amostra interpolada no tempo T: devolve as duas linhas vizinhas e a fração entre elas */
  function posicao(T) {
    let lo = 0, hi = A.length - 1;
    while (lo < hi - 1) { const m = (lo + hi) >> 1; if (A[m][C.t] <= T) lo = m; else hi = m; }
    const a = A[lo], b = A[Math.min(lo + 1, A.length - 1)], d = b[C.t] - a[C.t];
    return { i: lo, a, b, f: d > 1e-9 ? Math.min(1, Math.max(0, (T - a[C.t]) / d)) : 0 };
  }
  const lerp = (p, c) => C[c] === undefined ? null : p.a[C[c]] + (p.b[C[c]] - p.a[C[c]]) * p.f;
  function angulo(p) {
    let d = p.b[C.th] - p.a[C.th];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return p.a[C.th] + d * p.f;
  }
  return { C, tmax, passo: rec.passo || 0.1, posicao, lerp, angulo };
}

export function criarReproducao(rec) {
  const I = criarInterpolador(rec), { C, tmax, posicao, lerp, angulo } = I;
  /* o robô da reprodução é um Sim de verdade, sem programa: quem o move é a gravação */
  const rs = new Sim(clonar(rec.robo.snap), clonar(hidratarPista(rec.pista.snap)), { vars: [], funcs: [], main: [] }, { fisica: rec.fisica, regras: rec.regras, livre: true, gravar: false });
  const eventosVit = rec.eventos.filter(e => e.v !== undefined && e.acao);
  const trilha = rec.amostras.map(a => [a[C.x], a[C.y]]);

  /* vítimas no instante T, refeitas a partir dos eventos de pegar e soltar; devolve true se a garra está fechada */
  function vitimasEm(T) {
    if (!rs.vitimas) return false;
    let garra = false;
    const orig = rec.pista.snap.cenario && rec.pista.snap.cenario.vitimas;
    rs.vitimas.forEach((v, i) => { const o = orig && orig[i]; if (o) { v.x = o.x; v.y = o.y; v.st = 'livre'; } });
    for (const e of eventosVit) {
      if (e.t > T) break;
      const v = rs.vitimas[e.v]; if (!v) continue;
      if (e.acao === 'pegou') { v.st = 'presa'; garra = true; }
      else { v.x = e.vx; v.y = e.vy; v.st = e.tipo === 'resgate' ? 'resgatada' : 'livre'; garra = false; }
    }
    return garra;
  }
  /* põe o robô do Sim no instante T (limitado ao fim da gravação) e devolve a posição na gravação */
  function aplicar(T) {
    T = Math.min(tmax, Math.max(0, T));
    const p = posicao(T);
    rs.x = lerp(p, 'x'); rs.y = lerp(p, 'y'); rs.th = angulo(p); rs.t = T;
    const garraFechada = vitimasEm(T);
    rs.garraAberta = !garraFechada;
    rs.segurando = null;
    if (garraFechada && rs.garraPt) {
      const v = rs.vitimas.find(q => q.st === 'presa'), q = rs.mundo(rs.garraPt[0], rs.garraPt[1]);
      if (v) { v.x = q[0]; v.y = q[1]; }
    }
    return p;
  }
  return { rec, C, rs, tmax, trilha, passo: I.passo, posicao, lerp, angulo, aplicar };
}
