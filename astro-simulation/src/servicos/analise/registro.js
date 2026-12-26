/* ===== Registro de uma execução simulada e suas métricas. ===== */
import { BLOCOS } from '../../dominio/programa/blocos.js';
import { Est, angDif, clonar } from '../../nucleo/matematica.js';
import { leveRobo, levePista } from './anexos.js';

const COD_COR_NOME = ['preto', 'branco', 'verde', 'vermelho'];

/* texto de um bloco, para o replay e os relatórios dizerem o que o robô estava fazendo */
export function descreverBloco(no) {
  const def = BLOCOS[no.t];
  if (!def) return String(no.t);
  return def.p.map(p => {
    if (typeof p === 'string') return p;
    if (p.f) { const x = no.f[p.f]; return p.lista ? x : (p.o.find(o => o[0] === x) || [0, x])[1]; }
    const x = no.v[p.v];
    return x && typeof x === 'object' ? '(' + descreverBloco(x) + ')' : x === null || x === undefined ? '…' : String(x);
  }).join(' ');
}

function rotulosDoPrograma(prog) {
  const mapa = {};
  const no = n => {
    if (!n || typeof n !== 'object') return;
    if (n.id && n.t) mapa[n.id] = descreverBloco(n);
    for (const k in n.v || {}) no(n.v[k]);
    (n.b || []).forEach(no); (n.a || []).forEach(no);
  };
  (prog.main || []).forEach(no);
  (prog.funcs || []).forEach(fn => (fn.b || []).forEach(no));
  return mapa;
}

export const contarBlocos = prog => Object.keys(rotulosDoPrograma(prog)).length;

/* assinatura curta do programa (hash FNV-1a do conteúdo, sem os ids dos blocos): detecta programas diferentes com o mesmo nome */
export function assinarPrograma(prog) {
  const s = typeof prog === 'string' ? prog : JSON.stringify(prog, (k, v) => k === 'id' ? undefined : v);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function criarRegistro(sim, meta = {}) {
  const g = sim.g, rl = sim.prog.js || sim.prog.py ? {} : rotulosDoPrograma(sim.prog);
  const rec = {
    id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    quando: new Date().toISOString(), origem: 'simulado', contexto: meta.contexto || 'pista', rotulo: meta.rotulo || '',
    robo: { nome: sim.robo.nome, rpm: sim.robo.rpm, largura: +g.largura.toFixed(1), bitola: +g.bitola.toFixed(1), diam: +g.diam.toFixed(1), vmax: +g.vmax.toFixed(1), snap: leveRobo(sim.robo) },
    pista: { nome: sim.pista.nome || 'Pista', snap: levePista(sim.pista) },
    programa: { tipo: sim.prog.py ? 'python' : sim.prog.js ? 'javascript' : 'blocos', nome: meta.programaNome || (sim.prog.py ? 'Código Python' : sim.prog.js ? 'Código JavaScript' : 'Programa em blocos'), blocos: contarBlocos(sim.prog), assinatura: assinarPrograma(sim.prog.py || sim.prog.js || sim.prog) },
    regras: Object.assign({}, sim.regras), fisica: Object.assign({}, sim.fis), ruido: !!sim.ruido,
    resultado: {
      fim: sim.fim, falha: sim.falha, pontos: sim.pontos, pontosMax: sim.pontosMax, tempo: +sim.t.toFixed(2), falhas: sim.falhas, voltas: sim.voltas,
      colisoes: sim.colisoes, reposicoes: sim.reposicoes, penalidades: sim.penalidades, bonus: sim.bonus, resgatadas: sim.resgatadas, vitimas: sim.vitimas.length,
      derrapando: +sim.estat.derrapando.toFixed(2), saturado: +sim.estat.saturado.toFixed(2),
    },
    canais: sim.canais ? sim.canais.slice() : [], amostras: sim.amostras ? sim.amostras.map(a => a.slice()) : [], passo: sim.passoGrav || 0.1,
    blocos: sim.blocosVistos ? sim.blocosVistos.map(id => rl[id] || '(bloco)') : [],
    eventos: sim.eventos.slice(),
  };
  rec.metricas = metricasDe(rec);
  return rec;
}

export function colunas(rec) { const o = {}; rec.canais.forEach((c, i) => { o[c] = i; }); return o; }

export function metricasDe(rec) {
  const A = rec.amostras, C = colunas(rec), r = rec.resultado;
  const m = { tempo: r.tempo, pontos: r.pontos, falhas: r.falhas, colisoes: r.colisoes || 0, reposicoes: r.reposicoes || 0 };
  m.pontosPorMin = r.tempo > 0 ? +(r.pontos / (r.tempo / 60)).toFixed(1) : 0;
  if (A.length < 3 || C.t === undefined) { m.semTraco = true; return m; }
  let dist = 0, giro = 0, parado = 0, fora = 0, osc = 0, vmax = 0, soma = 0, nMov = 0, ant = 0;
  const erros = [], dt = rec.passo || 0.1;
  for (let i = 0; i < A.length; i++) {
    const a = A[i], v = (a[C.vl] + a[C.vr]) / 2;
    if (i) { const b = A[i - 1]; dist += Math.hypot(a[C.x] - b[C.x], a[C.y] - b[C.y]); giro += Math.abs(angDif(a[C.th] * 180 / Math.PI, b[C.th] * 180 / Math.PI)); }
    vmax = Math.max(vmax, Math.abs(v));
    if (Math.abs(v) < 0.5 && Math.abs(a[C.vl] - a[C.vr]) < 0.5) parado += dt; else { soma += Math.abs(v); nMov++; }
    if (C.erro !== undefined) { erros.push(a[C.erro]); if (a[C.erro] > 2.5) fora += dt; }
    const d = a[C.al] - a[C.ar];
    if (Math.abs(d) > 6) { const s = Math.sign(d); if (ant && s !== ant) osc++; ant = s; }
  }
  const dur = Math.max(dt, A[A.length - 1][C.t] - A[0][C.t]);
  Object.assign(m, {
    distancia: +dist.toFixed(0), velMedia: +(nMov ? soma / nMov : 0).toFixed(1), velMax: +vmax.toFixed(1), giroTotal: +giro.toFixed(0),
    tempoParado: +parado.toFixed(1), tempoForaLinha: +fora.toFixed(1), pctForaLinha: +(fora / dur * 100).toFixed(1),
    erroRMS: +Est.rms(erros).toFixed(2), erroMax: +Est.max(erros).toFixed(1), oscilacoes: +(osc / dur).toFixed(2),
  });
  return m;
}
