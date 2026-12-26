/* ===== Documento: texto corrido, tabelas e gráficos vetoriais sobre o escritor de PDF, com quebra de página automática. ===== */
import { LADRILHO } from '../../nucleo/constantes.js';
import { PDF } from './pdf.js';

export const COR = { texto: '#16191d', suave: '#5c6670', linha: '#c9d1d8', grade: '#e3e8ec', fundo: '#f1f4f6', faixa: '#f7f9fa', a: '#1f5fbf', b: '#c2570a', ok: '#0a7a41', ruim: '#bd2a22', aviso: '#a15c00' };
const CORES_SERIE = ['#1f5fbf', '#c2570a', '#1f8a5b', '#8e3b8f', '#7a6a00'];

/* eixo com passos de 1, 2 ou 5 vezes uma potência de 10 */
function marcas(min, max, n = 5) {
  if (!(max > min)) max = min + 1;
  const bruto = (max - min) / n, pot = 10 ** Math.floor(Math.log10(bruto)), f = bruto / pot;
  const passo = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * pot, v = [];
  for (let x = Math.ceil(min / passo - 1e-9) * passo; x <= max + 1e-9; x += passo) v.push(+x.toFixed(10));
  return v;
}
const num = (v, c = 1) => v === null || v === undefined || !Number.isFinite(+v) ? '—' : (+v).toFixed(c).replace('.', ',');
export const formatoNumero = num;
const z2 = v => String(v).padStart(2, '0');
export const dataHora = iso => { const d = new Date(iso); return isNaN(d) ? '' : `${z2(d.getDate())}/${z2(d.getMonth() + 1)}/${d.getFullYear()} ${z2(d.getHours())}:${z2(d.getMinutes())}`; };

export class Documento {
  constructor({ titulo, autor, criador, rodape }) {
    this.pdf = new PDF({ titulo, autor, criador, data: new Date() });
    this.titulo = titulo; this.rodape = rodape;
    this.M = { e: 44, d: 44, t: 50, b: 54 };
    this.larg = this.pdf.W - this.M.e - this.M.d;
    this.nova();
  }
  nova() { this.pdf.novaPagina(); this.y = this.M.t; }
  garantir(h) { if (this.y + h > this.pdf.H - this.M.b) this.nova(); }
  espaco(h) { this.y += h; }

  capa(titulo, subtitulo, linhas) {
    this.pdf.texto(this.M.e, this.y + 16, titulo, { tam: 21, fonte: 'B', cor: COR.texto }); this.y += 26;
    this.pdf.texto(this.M.e, this.y + 10, subtitulo, { tam: 10.5, cor: COR.suave }); this.y += 18;
    for (const l of linhas) { this.pdf.texto(this.M.e, this.y + 9, l, { tam: 9, cor: COR.suave }); this.y += 12.5; }
    this.pdf.linha(this.M.e, this.y + 4, this.M.e + this.larg, this.y + 4, { cor: COR.texto, larg: 1.2 }); this.y += 14;
  }
  secao(txt) {
    this.garantir(90); this.y += 8;
    this.pdf.texto(this.M.e, this.y + 12, txt, { tam: 13, fonte: 'B' }); this.y += 18;
    this.pdf.linha(this.M.e, this.y, this.M.e + this.larg, this.y, { cor: COR.linha, larg: 0.7 }); this.y += 8;
  }
  subsecao(txt) { this.garantir(70); this.y += 4; this.pdf.texto(this.M.e, this.y + 10, txt, { tam: 10.5, fonte: 'B' }); this.y += 15; }
  paragrafo(txt, { tam = 9.5, cor = COR.texto, fonte = 'N', largura = this.larg, recuo = 0 } = {}) {
    const alt = tam * 1.38;
    for (const l of this.pdf.quebrar(txt, largura - recuo, tam, fonte)) {
      this.garantir(alt); this.pdf.texto(this.M.e + recuo, this.y + tam, l, { tam, fonte, cor }); this.y += alt;
    }
    this.y += 3;
  }
  lista(itens, opc = {}) {
    for (const t of itens) {
      const tam = opc.tam || 9.5, linhas = this.pdf.quebrar(t, this.larg - 14, tam), alt = tam * 1.38;
      this.garantir(alt * linhas.length);
      this.pdf.texto(this.M.e + 3, this.y + tam, '•', { tam });
      linhas.forEach((l, i) => { this.pdf.texto(this.M.e + 14, this.y + tam + i * alt, l, { tam, cor: opc.cor || COR.texto }); });
      this.y += alt * linhas.length + 1.5;
    }
    this.y += 3;
  }
  /* quadro com borda para avisos que o leitor não pode deixar de ver */
  aviso(txt, cor = COR.aviso) {
    const tam = 9, alt = tam * 1.38, linhas = this.pdf.quebrar(txt, this.larg - 20, tam), h = linhas.length * alt + 14;
    this.garantir(h + 4);
    this.pdf.retangulo(this.M.e, this.y, this.larg, h, { fundo: COR.faixa, borda: cor, larg: 0.8 });
    this.pdf.retangulo(this.M.e, this.y, 3, h, { fundo: cor });
    linhas.forEach((l, i) => this.pdf.texto(this.M.e + 12, this.y + 10 + tam * 0.85 + i * alt - 4, l, { tam, cor: COR.texto }));
    this.y += h + 8;
  }
  kpis(itens, colunas = 4) {
    const gap = 6, w = (this.larg - gap * (colunas - 1)) / colunas, h = 42;
    for (let i = 0; i < itens.length; i += colunas) {
      this.garantir(h + gap);
      itens.slice(i, i + colunas).forEach((k, j) => {
        const x = this.M.e + j * (w + gap);
        this.pdf.retangulo(x, this.y, w, h, { fundo: COR.fundo });
        this.pdf.texto(x + 7, this.y + 11, k.rot, { tam: 7.5, cor: COR.suave });
        this.pdf.texto(x + 7, this.y + 27, k.val, { tam: 14, fonte: 'B' });
        if (k.nota) this.pdf.texto(x + 7, this.y + 37, k.nota, { tam: 7, cor: COR.suave });
      });
      this.y += h + gap;
    }
  }

  /* tabela: colunas [{t, w (fração da largura), al: 'e'|'d'|'c'}], linhas de textos; o cabeçalho se repete em cada página */
  tabela(colunas, linhas, { tam = 8 } = {}) {
    const soma = colunas.reduce((s, c) => s + c.w, 0), ws = colunas.map(c => c.w / soma * this.larg), pad = 4, alt = tam * 1.28;
    const xs = ws.reduce((a, w, i) => (a.push(i ? a[i - 1] + ws[i - 1] : this.M.e), a), []);
    const cab = () => {
      this.garantir(alt + 12);
      this.pdf.retangulo(this.M.e, this.y, this.larg, alt + 6, { fundo: COR.fundo });
      colunas.forEach((c, i) => { const x = c.al === 'd' ? xs[i] + ws[i] - pad : c.al === 'c' ? xs[i] + ws[i] / 2 : xs[i] + pad; this.pdf.texto(x, this.y + alt + 1, c.t, { tam, fonte: 'B', alinhar: c.al || 'e' }); });
      this.y += alt + 6;
    };
    this.garantir(alt * 3 + 16);
    cab();
    linhas.forEach((l, k) => {
      const cel = l.map((v, i) => this.pdf.quebrar(String(v === null || v === undefined ? '' : v), ws[i] - 2 * pad, tam));
      const n = Math.max(1, ...cel.map(c => c.length)), h = n * alt + 5;
      if (this.y + h > this.pdf.H - this.M.b) { this.nova(); cab(); }
      if (k % 2) this.pdf.retangulo(this.M.e, this.y, this.larg, h, { fundo: COR.faixa });
      cel.forEach((ls, i) => ls.forEach((t, j) => {
        const c = colunas[i], x = c.al === 'd' ? xs[i] + ws[i] - pad : c.al === 'c' ? xs[i] + ws[i] / 2 : xs[i] + pad;
        this.pdf.texto(x, this.y + alt * (j + 1) + 0.5, t, { tam, alinhar: c.al || 'e' });
      }));
      this.y += h;
    });
    this.pdf.linha(this.M.e, this.y, this.M.e + this.larg, this.y, { cor: COR.linha });
    this.y += 8;
  }

  /* gráfico de linhas: series [{nome, dados: [[x, y]], cor, tracejado}]; marcas verticais [{x, cor}] */
  graficoLinhas({ titulo, series, xTitulo = '', yTitulo = '', alt = 150, xMin, xMax, yMin, yMax, marcas: mv = [], faixas = [], xInteiro = false }) {
    const todos = series.flatMap(s => s.dados);
    if (!todos.length) return;
    const P = this.pdf, ml = 46, mr = 10, mt = 6, mb = xTitulo ? 30 : 20, W = this.larg;
    this.garantir(alt + 26 + (titulo ? 14 : 0));
    if (titulo) { P.texto(this.M.e, this.y + 9, titulo, { tam: 9, fonte: 'B' }); this.y += 14; }
    xMin = xMin === undefined ? Math.min(...todos.map(p => p[0])) : xMin; xMax = xMax === undefined ? Math.max(...todos.map(p => p[0])) : xMax;
    yMin = yMin === undefined ? Math.min(...todos.map(p => p[1])) : yMin; yMax = yMax === undefined ? Math.max(...todos.map(p => p[1])) : yMax;
    if (xMax - xMin < 1e-9) xMax = xMin + 1;
    if (yMax - yMin < 1e-9) yMax = yMin + 1;
    const ty = marcas(yMin, yMax, 4), tx = marcas(xMin, xMax, 6).filter(v => !xInteiro || Number.isInteger(v));
    if (ty.length) { yMin = Math.min(yMin, ty[0]); yMax = Math.max(yMax, ty[ty.length - 1]); }
    const x0 = this.M.e + ml, x1 = this.M.e + W - mr, y0 = this.y + mt, y1 = this.y + alt - mb;
    const X = x => x0 + (x - xMin) / (xMax - xMin) * (x1 - x0), Y = y => y1 - (y - yMin) / (yMax - yMin) * (y1 - y0);
    for (const f of faixas) P.retangulo(x0, Y(Math.min(f.y1, yMax)), x1 - x0, Math.max(0, Y(Math.max(f.y0, yMin)) - Y(Math.min(f.y1, yMax))), { fundo: f.cor || '#dff2e7' });
    const casas = ty.length > 1 ? Math.max(0, Math.min(3, -Math.floor(Math.log10(Math.abs(ty[1] - ty[0]) || 1)))) : 0;
    const casasX = tx.length > 1 ? Math.max(0, Math.min(3, -Math.floor(Math.log10(Math.abs(tx[1] - tx[0]) || 1)))) : 0;
    for (const v of ty) { P.linha(x0, Y(v), x1, Y(v), { cor: COR.grade, larg: 0.5 }); P.texto(x0 - 4, Y(v) + 2.5, num(v, casas), { tam: 7, alinhar: 'd', cor: COR.suave }); }
    for (const v of tx) P.texto(X(v), y1 + 10, num(v, casasX), { tam: 7, alinhar: 'c', cor: COR.suave });
    P.linha(x0, y1, x1, y1, { cor: '#7a858f', larg: 0.8 }); P.linha(x0, y0, x0, y1, { cor: '#7a858f', larg: 0.8 });
    if (xTitulo) P.texto((x0 + x1) / 2, y1 + 22, xTitulo, { tam: 7.5, alinhar: 'c', cor: COR.suave });
    if (yTitulo) P.textoGirado(this.M.e + 7, (y0 + y1) / 2, yTitulo, { tam: 7.5 });
    for (const m of mv) if (m.x >= xMin && m.x <= xMax) P.linha(X(m.x), y0, X(m.x), y1, { cor: m.cor || COR.ruim, larg: 0.8, tracejado: [3, 2] });
    series.forEach((s, i) => {
      let d = s.dados; const k = Math.ceil(d.length / 500);
      if (k > 1) d = d.filter((_, j) => j % k === 0 || j === d.length - 1);
      const pts = d.map(p => [X(Math.max(xMin, Math.min(xMax, p[0]))), Y(Math.max(yMin, Math.min(yMax, p[1])))]);
      if (pts.length === 1) P.retangulo(pts[0][0] - 1.5, pts[0][1] - 1.5, 3, 3, { fundo: s.cor || CORES_SERIE[i % 5] });
      else P.polilinha(pts, { cor: s.cor || CORES_SERIE[i % 5], larg: 1.2, tracejado: s.tracejado ? [4, 2.5] : null });
    });
    this.y += alt;
    if (series.length > 1 || series[0].nome) this.legenda(series.map((s, i) => ({ nome: s.nome, cor: s.cor || CORES_SERIE[i % 5], tracejado: s.tracejado })));
    this.y += 6;
  }
  legenda(itens) {
    let x = this.M.e + 46; this.garantir(14);
    for (const it of itens) {
      this.pdf.linha(x, this.y + 6, x + 16, this.y + 6, { cor: it.cor, larg: 1.6, tracejado: it.tracejado ? [4, 2.5] : null });
      const w = this.pdf.texto(x + 20, this.y + 9, it.nome, { tam: 8 }); x += w + 34;
    }
    this.y += 13;
  }

  /* barras: itens [{rotulo, valor, cor}] */
  graficoBarras({ titulo, itens, yTitulo = '', alt = 130, yMax }) {
    if (!itens.length) return;
    const P = this.pdf, ml = 46, mr = 10, mt = 6, mb = 16, W = this.larg;
    this.garantir(alt + 18 + (titulo ? 14 : 0));
    if (titulo) { P.texto(this.M.e, this.y + 9, titulo, { tam: 9, fonte: 'B' }); this.y += 14; }
    yMax = yMax || Math.max(1, ...itens.map(i => i.valor)) * 1.05;
    const ty = marcas(0, yMax, 4); yMax = Math.max(yMax, ty[ty.length - 1] || yMax);
    const x0 = this.M.e + ml, x1 = this.M.e + W - mr, y0 = this.y + mt, y1 = this.y + alt - mb, Y = v => y1 - v / yMax * (y1 - y0);
    for (const v of ty) { P.linha(x0, Y(v), x1, Y(v), { cor: COR.grade }); P.texto(x0 - 4, Y(v) + 2.5, num(v, 0), { tam: 7, alinhar: 'd', cor: COR.suave }); }
    P.linha(x0, y1, x1, y1, { cor: '#7a858f', larg: 0.8 });
    if (yTitulo) P.textoGirado(this.M.e + 7, (y0 + y1) / 2, yTitulo, { tam: 7.5 });
    const w = (x1 - x0) / itens.length, bw = Math.min(26, w * 0.7);
    itens.forEach((it, i) => {
      const x = x0 + w * i + (w - bw) / 2, y = Y(Math.min(it.valor, yMax));
      P.retangulo(x, y, bw, Math.max(0.6, y1 - y), { fundo: it.cor || CORES_SERIE[0] });
      if (itens.length <= 30) P.texto(x + bw / 2, y1 + 9, it.rotulo, { tam: 6.5, alinhar: 'c', cor: COR.suave });
    });
    this.y += alt + 4;
  }

  /* trajetórias sobre a grade de ladrilhos da pista (a linha preta da pista não é redesenhada) */
  graficoTrajetoria({ titulo, pista, trilhas, larg = 330 }) {
    const P = this.pdf, Wc = pista.cols * LADRILHO, Hc = pista.rows * LADRILHO, k = larg / Wc, h = Hc * k;
    this.garantir(h + 30 + (titulo ? 14 : 0));
    if (titulo) { P.texto(this.M.e, this.y + 9, titulo, { tam: 9, fonte: 'B' }); this.y += 14; }
    const x0 = this.M.e, y0 = this.y + 2;
    P.retangulo(x0, y0, larg, h, { fundo: '#fbfbf9', borda: '#9aa5ae', larg: 0.8 });
    for (const key of Object.keys(pista.celulas || {})) {
      const [c, r] = key.split(',').map(Number), cel = pista.celulas[key];
      if (c >= pista.cols || r >= pista.rows) continue;
      P.retangulo(x0 + c * LADRILHO * k + 0.4, y0 + r * LADRILHO * k + 0.4, LADRILHO * k - 0.8, LADRILHO * k - 0.8, { fundo: '#e8ecee' });
      if (cel.t === 'partida' || cel.t === 'chegada') P.texto(x0 + (c + 0.5) * LADRILHO * k, y0 + (r + 0.5) * LADRILHO * k + 2, cel.t === 'partida' ? 'PARTIDA' : 'CHEGADA', { tam: 6, alinhar: 'c', cor: COR.suave, fonte: 'B' });
    }
    for (let c = 0; c <= pista.cols; c++) P.linha(x0 + c * LADRILHO * k, y0, x0 + c * LADRILHO * k, y0 + h, { cor: COR.grade, larg: 0.4 });
    for (let r = 0; r <= pista.rows; r++) P.linha(x0, y0 + r * LADRILHO * k, x0 + larg, y0 + r * LADRILHO * k, { cor: COR.grade, larg: 0.4 });
    trilhas.forEach((t, i) => {
      const pts = t.pts.filter((_, j) => j % Math.ceil(t.pts.length / 600) === 0).map(p => [x0 + p[0] * k, y0 + p[1] * k]);
      P.polilinha(pts, { cor: t.cor || CORES_SERIE[i % 5], larg: 1.3, tracejado: t.tracejado ? [4, 2.5] : null });
    });
    this.y = y0 + h + 4;
    if (trilhas.length) this.legenda(trilhas.map((t, i) => ({ nome: t.nome, cor: t.cor || CORES_SERIE[i % 5], tracejado: t.tracejado })));
    this.paragrafo('Quadrados cinza: ladrilhos do percurso. A linha preta desenhada em cada ladrilho não é redesenhada aqui.', { tam: 7.5, cor: COR.suave });
  }

  /* termina e devolve os bytes, com o rodapé em todas as páginas */
  fechar() {
    return this.pdf.bytes((i, n, p) => {
      p.linha(this.M.e, p.H - 36, this.M.e + this.larg, p.H - 36, { cor: COR.linha, larg: 0.5 });
      p.texto(this.M.e, p.H - 25, this.rodape, { tam: 7.5, cor: COR.suave });
      p.texto(this.M.e + this.larg, p.H - 25, 'Página ' + i + ' de ' + n, { tam: 7.5, cor: COR.suave, alinhar: 'd' });
      if (i > 1) p.texto(this.M.e + this.larg, 30, this.titulo, { tam: 7.5, cor: COR.suave, alinhar: 'd' });
    });
  }
}

