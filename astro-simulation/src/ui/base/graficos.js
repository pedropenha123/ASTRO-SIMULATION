/* ===== Gráficos de linha e dispersão em SVG e ajuste de arenas em canvas. ===== */
import { LADRILHO } from '../../nucleo/constantes.js';
import { colunas } from '../../servicos/analise/registro.js';
import { pintarArena } from './arena.js';
import { el, sv } from './dom.js';
import { corSerie, fmt } from './formato.js';

/* eixo "bonito": passos de 1, 2 ou 5 vezes uma potência de 10 */
function marcasEixo(min, max, n = 5) {
  if (!(max > min)) max = min + 1;
  const bruto = (max - min) / n, pot = 10 ** Math.floor(Math.log10(bruto)), f = bruto / pot;
  const passo = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pot;
  const ini = Math.ceil(min / passo - 1e-9) * passo, v = [];
  for (let x = ini; x <= max + 1e-9; x += passo) v.push(+x.toFixed(10));
  return v;
}

/* em celular, desenha o gráfico na largura da tela em vez de encolher um desenho largo (os textos do eixo ficariam miúdos) */
function larguraDoGrafico(larg) {
  const tela = typeof document !== 'undefined' ? document.documentElement.clientWidth : 0;
  return tela && tela < 700 ? Math.min(larg, Math.max(300, tela - 56)) : larg;
}

const casasEixo = v => v.length > 1 ? Math.max(0, Math.min(3, -Math.floor(Math.log10(Math.abs(v[1] - v[0]) || 1)))) : 0;

export const Graf = {
  /* séries: [{nome, dados:[[x,y]...], cor?, passo?:bool}]. Devolve um bloco com o gráfico em SVG e a legenda. */
  linhas({ series, larg = 640, alt = 220, xTitulo = '', yTitulo = '', xMin, xMax, yMin, yMax, faixas = [], faixasX = [], marcas = [], cursor = null, rotulo = 'Gráfico', legenda = true }) {
    larg = larguraDoGrafico(larg);
    const M = { l: 46, r: 12, t: yTitulo ? 22 : 10, b: xTitulo ? 36 : 24 };
    const todos = series.flatMap(s => s.dados);
    if (xMin === undefined) xMin = todos.length ? Math.min(...todos.map(p => p[0])) : 0;
    if (xMax === undefined) xMax = todos.length ? Math.max(...todos.map(p => p[0])) : 1;
    if (yMin === undefined) yMin = todos.length ? Math.min(...todos.map(p => p[1])) : 0;
    if (yMax === undefined) yMax = todos.length ? Math.max(...todos.map(p => p[1])) : 1;
    if (yMax - yMin < 1e-9) { yMax += 1; yMin -= 0; }
    if (xMax - xMin < 1e-9) xMax = xMin + 1;
    const X = x => M.l + (x - xMin) / (xMax - xMin) * (larg - M.l - M.r), Y = y => alt - M.b - (y - yMin) / (yMax - yMin) * (alt - M.t - M.b);
    const g = sv('svg', { class: 'gf', viewBox: `0 0 ${larg} ${alt}`, role: 'img', 'aria-label': rotulo });
    const ty = marcasEixo(yMin, yMax, 4), tx = marcasEixo(xMin, xMax, Math.max(2, Math.min(8, Math.floor(larg / 90)))), cy = casasEixo(ty), cx = casasEixo(tx);
    for (const f of faixas) g.append(sv('rect', { x: M.l, y: Y(Math.min(f.y1, yMax)), width: larg - M.l - M.r, height: Math.max(0, Y(Math.max(f.y0, yMin)) - Y(Math.min(f.y1, yMax))), fill: f.cor || 'var(--s3)', opacity: f.opacidade || 0.12 }));
    for (const f of faixasX) { const a = Math.max(f.x0, xMin), b = Math.min(f.x1, xMax); if (b > a) g.append(sv('rect', { x: X(a), y: M.t, width: X(b) - X(a), height: alt - M.t - M.b, fill: f.cor || 'var(--bad)', opacity: f.opacidade || 0.15 })); }
    for (const v of ty) { g.append(sv('line', { class: 'grade-g', x1: M.l, x2: larg - M.r, y1: Y(v), y2: Y(v) })); const t = sv('text', { x: M.l - 6, y: Y(v) + 3.5, 'text-anchor': 'end' }); t.textContent = fmt(v, cy); g.append(t); }
    for (const v of tx) { const t = sv('text', { x: X(v), y: alt - M.b + 14, 'text-anchor': 'middle' }); t.textContent = fmt(v, cx); g.append(t); }
    g.append(sv('line', { class: 'eixo', x1: M.l, x2: larg - M.r, y1: alt - M.b, y2: alt - M.b }), sv('line', { class: 'eixo', x1: M.l, x2: M.l, y1: M.t, y2: alt - M.b }));
    if (xTitulo) { const t = sv('text', { x: (M.l + larg - M.r) / 2, y: alt - 4, 'text-anchor': 'middle' }); t.textContent = xTitulo; g.append(t); }
    if (yTitulo) { const t = sv('text', { x: 4, y: 11, 'text-anchor': 'start' }); t.textContent = yTitulo; g.append(t); }
    for (const m of marcas) {
      if (m.x < xMin || m.x > xMax) continue;
      g.append(sv('line', { x1: X(m.x), x2: X(m.x), y1: M.t, y2: alt - M.b, stroke: m.cor || 'var(--bad)', 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0.8 }));
    }
    series.forEach((s, i) => {
      let d = s.dados;
      if (d.length > 700) { const k = Math.ceil(d.length / 700); d = d.filter((_, j) => j % k === 0 || j === d.length - 1); }
      if (!d.length) return;
      let path = '';
      d.forEach((p, j) => {
        const x = X(p[0]), y = Y(Math.max(yMin, Math.min(yMax, p[1])));
        if (!j) path += `M${x.toFixed(1)} ${y.toFixed(1)}`;
        else path += s.passo ? `H${x.toFixed(1)}V${y.toFixed(1)}` : `L${x.toFixed(1)} ${y.toFixed(1)}`;
      });
      g.append(sv('path', { d: path, fill: 'none', stroke: s.cor || corSerie(i), 'stroke-width': s.largura || 1.6, 'stroke-linejoin': 'round', 'stroke-dasharray': s.tracejado ? '5 3' : null }));
      if (d.length <= 40) for (const p of d) g.append(sv('circle', { cx: X(p[0]), cy: Y(Math.max(yMin, Math.min(yMax, p[1]))), r: 2.6, fill: s.cor || corSerie(i) }));
    });
    const cur = sv('line', { y1: M.t, y2: alt - M.b, stroke: 'var(--ink)', 'stroke-width': 1.2, visibility: 'hidden' });
    const mover = x => { if (x === null || x < xMin || x > xMax) return cur.setAttribute('visibility', 'hidden'); cur.setAttribute('x1', X(x)); cur.setAttribute('x2', X(x)); cur.setAttribute('visibility', 'visible'); };
    g.append(cur); mover(cursor);
    const leg = legenda && series.length > 1 ? el('div', { class: 'legenda-h' }, ...series.map((s, i) => el('span', null, el('i', { style: 'background:' + (s.cor || corSerie(i)) }), s.nome))) : null;
    const bloco = el('div', null, g, leg);
    bloco.moverCursor = mover;
    return bloco;
  },

  /* barras: itens [{rotulo, valor, cor?, tracejado?}] */
  barras({ itens, larg = 640, alt = 200, yTitulo = '', yMax, rotulo = 'Gráfico de barras', linhaRef = null }) {
    larg = larguraDoGrafico(larg);
    const M = { l: 46, r: 8, t: yTitulo ? 22 : 10, b: 24 };
    if (yMax === undefined) yMax = Math.max(1, ...itens.map(i => i.valor)) * 1.08;
    const ty = marcasEixo(0, yMax, 4), cy = casasEixo(ty);
    const Y = y => alt - M.b - y / yMax * (alt - M.t - M.b);
    const g = sv('svg', { class: 'gf', viewBox: `0 0 ${larg} ${alt}`, role: 'img', 'aria-label': rotulo });
    for (const v of ty) { g.append(sv('line', { class: 'grade-g', x1: M.l, x2: larg - M.r, y1: Y(v), y2: Y(v) })); const t = sv('text', { x: M.l - 6, y: Y(v) + 3.5, 'text-anchor': 'end' }); t.textContent = fmt(v, cy); g.append(t); }
    g.append(sv('line', { class: 'eixo', x1: M.l, x2: larg - M.r, y1: alt - M.b, y2: alt - M.b }));
    if (yTitulo) { const t = sv('text', { x: 4, y: 11 }); t.textContent = yTitulo; g.append(t); }
    const w = (larg - M.l - M.r) / Math.max(1, itens.length), bw = Math.max(3, Math.min(36, w * 0.66));
    itens.forEach((it, i) => {
      const x = M.l + w * i + (w - bw) / 2, y = Y(Math.min(it.valor, yMax));
      const r = sv('rect', { x, y, width: bw, height: Math.max(0, alt - M.b - y), fill: it.cor || 'var(--s1)', rx: 2, opacity: it.tracejado ? 0.55 : 1 });
      const tt = sv('title'); tt.textContent = (it.rotulo || '') + ': ' + fmt(it.valor, 1); r.append(tt);
      g.append(r);
      if (itens.length <= 24) { const t = sv('text', { x: x + bw / 2, y: alt - M.b + 13, 'text-anchor': 'middle' }); t.textContent = it.rotulo || ''; g.append(t); }
    });
    if (linhaRef !== null) g.append(sv('line', { x1: M.l, x2: larg - M.r, y1: Y(linhaRef), y2: Y(linhaRef), stroke: 'var(--bad)', 'stroke-width': 1, 'stroke-dasharray': '4 3' }));
    return g;
  },

  /* arena com uma ou mais trajetórias, para comparar execuções */
  trilhas(pista, trilhas, larg = 520) {
    const cv = el('canvas', { class: 'arena-mod', 'aria-label': 'Trajetórias na arena' });
    const W = pista.cols * LADRILHO, H = pista.rows * LADRILHO, dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(larg * dpr); cv.height = Math.round(larg * H / W * dpr);
    cv.style.width = larg + 'px'; cv.style.height = Math.round(larg * H / W) + 'px'; cv.style.maxWidth = '100%'; cv.style.height = 'auto';
    const c = cv.getContext('2d'), k = cv.width / W;
    c.setTransform(k, 0, 0, k, 0, 0);
    pintarArena(c, pista, null, { rastros: trilhas.map((t, i) => ({ pts: t.pts, cor: t.cor, largura: 0.9 })) });
    return cv;
  },
};

/* caminho (x,y em cm) de uma execução gravada */
export function caminhoDe(rec) {
  const C = colunas(rec);
  return rec.amostras.map(a => [a[C.x], a[C.y]]);
}

export function serieDe(rec, canal, fn) {
  const C = colunas(rec);
  if (C[canal] === undefined && !fn) return [];
  return rec.amostras.map(a => [a[C.t], fn ? fn(a, C) : a[C[canal]]]);
}

/* ajusta o canvas da arena à largura do quadro e devolve a escala (px por cm) */
export function ajustarArena(cv, pista, maxLarg = 640) {
  const W = pista.cols * LADRILHO, H = pista.rows * LADRILHO;
  const pai = cv.parentElement, larg = Math.min(maxLarg, Math.max(240, (pai && pai.clientWidth ? pai.clientWidth : maxLarg) - 4)), dpr = Math.min(2, window.devicePixelRatio || 1);
  const lw = Math.round(larg * dpr), lh = Math.round(larg * H / W * dpr);
  if (cv.width !== lw || cv.height !== lh) { cv.width = lw; cv.height = lh; cv.style.width = larg + 'px'; cv.style.height = Math.round(larg * H / W) + 'px'; }
  return cv.width / W;
}
