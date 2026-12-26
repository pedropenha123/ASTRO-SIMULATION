/* ===== Escritor de PDF mínimo, sem bibliotecas: páginas A4, texto (fontes padrão do PDF), linhas, retângulos e polilinhas. ===== */

/* larguras das fontes padrão (Helvetica e Helvetica-Bold, em milésimos de em) dos caracteres ASCII de 32 a 126; letras acentuadas usam a largura da letra base */
const LARG_N = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const LARG_B = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
  975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
  333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
const ESPECIAIS = { '–': 556, '—': 1000, '•': 350, '…': 1000, '°': 400, '×': 584, '·': 278, '±': 584, 'º': 365, 'ª': 370, '“': 500, '”': 500, '‘': 222, '’': 222 };

/* caracteres fora do Latin-1 e como ficam no PDF: os que a codificação WinAnsi tem vão por código, os outros viram texto parecido */
const WIN_ANSI = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 };
const SUBSTITUI = { '−': '-', '→': '->', '←': '<-', '≈': '~', '≤': '<=', '≥': '>=', '✓': 'sim', '≠': '!=', '▶': '>', '◀': '<', 'Δ': 'dif.' };

const A4 = { larg: 595.28, alt: 841.89 };
const FONTES = { N: 'F1', B: 'F2', M: 'F3' };

export function larguraTexto(s, tam, fonte = 'N') {
  if (fonte === 'M') return String(s).length * 0.6 * tam;
  const T = fonte === 'B' ? LARG_B : LARG_N;
  let w = 0;
  for (const ch of String(s).replace(/./gu, c => SUBSTITUI[c] !== undefined ? SUBSTITUI[c] : c)) {
    const c = ch.charCodeAt(0);
    if (c >= 32 && c <= 126) w += T[c - 32];
    else if (ESPECIAIS[ch] !== undefined) w += ESPECIAIS[ch];
    else { const b = ch.normalize('NFD').charCodeAt(0); w += b >= 32 && b <= 126 ? T[b - 32] : 556; }
  }
  return w * tam / 1000;
}

/* texto -> string PDF em ASCII puro: parênteses e barra com escape, o resto fora de 32..126 em octal */
function codificar(s) {
  let o = '';
  for (const ch of String(s)) {
    let t = SUBSTITUI[ch] !== undefined ? SUBSTITUI[ch] : ch;
    for (const c of t) {
      let b = c.charCodeAt(0);
      if (b > 255 || (b >= 0x80 && b < 0xA0)) b = WIN_ANSI[c] !== undefined ? WIN_ANSI[c] : 63;
      if (b === 40 || b === 41 || b === 92) o += '\\' + c;
      else if (b >= 32 && b <= 126) o += c;
      else if (b < 32) o += ' ';
      else o += '\\' + b.toString(8).padStart(3, '0');
    }
  }
  return '(' + o + ')';
}

const n2 = v => (Math.round(v * 100) / 100).toString();
function rgb(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '#000000') || [0, '00', '00', '00'];
  return [1, 2, 3].map(i => (parseInt(m[i], 16) / 255).toFixed(3)).join(' ');
}

export class PDF {
  constructor(meta = {}) { this.meta = meta; this.paginas = []; this.atual = null; this.W = A4.larg; this.H = A4.alt; }

  novaPagina() { this.atual = []; this.paginas.push(this.atual); return this.paginas.length; }
  _y(y) { return n2(this.H - y); }
  op(s) { this.atual.push(s); }

  /* coordenadas: x para a direita e y para baixo, a partir do canto superior esquerdo da página; y do texto é a linha de base */
  texto(x, y, s, { tam = 10, fonte = 'N', cor = '#111111', alinhar = 'e' } = {}) {
    const w = larguraTexto(s, tam, fonte);
    const x0 = alinhar === 'd' ? x - w : alinhar === 'c' ? x - w / 2 : x;
    this.op(`${rgb(cor)} rg BT /${FONTES[fonte]} ${n2(tam)} Tf ${n2(x0)} ${this._y(y)} Td ${codificar(s)} Tj ET`);
    return w;
  }
  /* texto girado 90° (título do eixo vertical) */
  textoGirado(x, y, s, { tam = 8, fonte = 'N', cor = '#444444' } = {}) {
    const w = larguraTexto(s, tam, fonte);
    this.op(`${rgb(cor)} rg BT /${FONTES[fonte]} ${n2(tam)} Tf 0 1 -1 0 ${n2(x)} ${n2(this.H - y - w / 2)} Tm ${codificar(s)} Tj ET`);
  }
  linha(x1, y1, x2, y2, { cor = '#888888', larg = 0.5, tracejado = null } = {}) {
    this.op(`${rgb(cor)} RG ${n2(larg)} w ${tracejado ? '[' + tracejado.join(' ') + '] 0 d' : '[] 0 d'} ${n2(x1)} ${this._y(y1)} m ${n2(x2)} ${this._y(y2)} l S`);
  }
  retangulo(x, y, w, h, { fundo = null, borda = null, larg = 0.5 } = {}) {
    const ops = fundo && borda ? 'B' : fundo ? 'f' : borda ? 'S' : 'n';
    this.op(`${fundo ? rgb(fundo) + ' rg ' : ''}${borda ? rgb(borda) + ' RG ' : ''}${n2(larg)} w [] 0 d ${n2(x)} ${n2(this.H - y - h)} ${n2(w)} ${n2(h)} re ${ops}`);
  }
  polilinha(pts, { cor = '#1f5fbf', larg = 1, tracejado = null } = {}) {
    if (pts.length < 2) return;
    let s = `${rgb(cor)} RG ${n2(larg)} w ${tracejado ? '[' + tracejado.join(' ') + '] 0 d' : '[] 0 d'} 1 j 1 J `;
    pts.forEach((p, i) => { s += `${n2(p[0])} ${this._y(p[1])} ${i ? 'l' : 'm'} `; });
    this.op(s + 'S');
  }
  /* quebra o texto em linhas que cabem em larguraMax */
  quebrar(s, larguraMax, tam = 10, fonte = 'N') {
    const saida = [];
    for (const par of String(s).split('\n')) {
      let atual = '';
      for (const palavra of par.split(/\s+/).filter(Boolean)) {
        let p = palavra;
        while (larguraTexto(p, tam, fonte) > larguraMax && p.length > 1) {      // palavra maior que a linha: corta
          let k = p.length - 1;
          while (k > 1 && larguraTexto(p.slice(0, k), tam, fonte) > larguraMax) k--;
          if (atual) { saida.push(atual); atual = ''; }
          saida.push(p.slice(0, k)); p = p.slice(k);
        }
        const t = atual ? atual + ' ' + p : p;
        if (larguraTexto(t, tam, fonte) <= larguraMax || !atual) atual = t; else { saida.push(atual); atual = p; }
      }
      saida.push(atual);
    }
    return saida;
  }

  /* devolve o arquivo PDF; rodape(i, total, pdf) desenha o que se repete em cada página */
  bytes(rodape) {
    if (rodape) this.paginas.forEach((p, i) => { this.atual = p; rodape(i + 1, this.paginas.length, this); });
    const objs = [];
    const add = s => { objs.push(s); return objs.length; };
    add('<< /Type /Catalog /Pages 2 0 R >>');
    add(null);                                                    // 2: lista de páginas, preenchida abaixo
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');
    const d = this.meta.data || new Date(), z = v => String(v).padStart(2, '0');
    const dataPdf = `D:${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}`;
    add(`<< /Title ${codificar(this.meta.titulo || 'Relatório')} /Author ${codificar(this.meta.autor || '')} /Creator ${codificar(this.meta.criador || '')} /Producer ${codificar(this.meta.criador || '')} /CreationDate (${dataPdf}) >>`);
    const kids = [];
    for (const ops of this.paginas) {
      const fluxo = ops.join('\n');
      const pag = objs.length + 1;
      kids.push(pag + ' 0 R');
      add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${pag + 1} 0 R >>`);
      add(`<< /Length ${fluxo.length} >>\nstream\n${fluxo}\nendstream`);
    }
    objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
    const desloc = [];
    objs.forEach((o, i) => { desloc.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + desloc.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const b = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255;
    return b;
  }
}
