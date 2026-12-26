/* ===== Python: analisador léxico (texto -> lista de tokens, com INDENT e DEDENT). ===== */

/* erro de Python com o nome da classe (SyntaxError, NameError...) e a linha do programa */
export class ErroPython extends Error {
  constructor(tipo, mensagem, linha, naoSuportado) {
    super(tipo + ': ' + mensagem + (linha ? ' (linha ' + linha + ')' : ''));
    this.tipo = tipo; this.mensagem = mensagem; this.linha = linha || 0; this.naoSuportado = !!naoSuportado;
  }
}

const OPERADORES = ['**=', '//=', '>>=', '<<=', '->', '**', '//', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<', '>>', ':=',
  '+', '-', '*', '/', '%', '<', '>', '=', '(', ')', '[', ']', '{', '}', ',', ':', '.', ';', '&', '|', '^', '~', '@'];
const ESCAPES = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', 0: '\0', a: '\x07', b: '\b', f: '\f', v: '\v' };

/* interpreta as barras invertidas de um texto entre aspas */
function desescapar(s, linha) {
  let o = '';
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\') { o += s[i]; continue; }
    const c = s[++i];
    if (c === '\n') continue;
    if (c === 'x') { o += String.fromCharCode(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; } else if (c === 'u') { o += String.fromCharCode(parseInt(s.slice(i + 1, i + 5), 16)); i += 4; } else if (c in ESCAPES) o += ESCAPES[c];
    else o += '\\' + (c === undefined ? '' : c);
  }
  return o;
}

export function tokenizar(src, linhaInicial = 1) {
  src = src.replace(/\r\n?/g, '\n');
  const T = [], n = src.length, pilha = [0];
  let i = 0, linha = linhaInicial, br = 0, inicio = true;
  const add = (t, v, extra) => T.push(Object.assign({ t, v, l: linha }, extra));
  while (i < n) {
    if (inicio && br === 0) {
      let col = 0, j = i;
      while (j < n && (src[j] === ' ' || src[j] === '\t')) { col = src[j] === '\t' ? (Math.floor(col / 8) + 1) * 8 : col + 1; j++; }
      if (j >= n || src[j] === '\n' || src[j] === '#') {              // linha em branco ou só comentário
        while (j < n && src[j] !== '\n') j++;
        i = j + 1; linha++; continue;
      }
      if (col > pilha[pilha.length - 1]) { pilha.push(col); add('ind'); } else {
        while (col < pilha[pilha.length - 1]) { pilha.pop(); add('ded'); }
        if (col !== pilha[pilha.length - 1]) throw new ErroPython('IndentationError', 'a indentação não bate com nenhum bloco acima (use 4 espaços por nível)', linha);
      }
      inicio = false; i = j;
    }
    const c = src[i];
    if (c === '\n') {
      if (br > 0) { linha++; i++; continue; }
      if (T.length && T[T.length - 1].t !== 'nl') add('nl');
      linha++; i++; inicio = true; continue;
    }
    if (c === ' ' || c === '\t') { i++; continue; }
    if (c === '#') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '\\' && src[i + 1] === '\n') { i += 2; linha++; continue; }
    const pre = /^([rRfFbBuU]{1,2})?('''|"""|'|")/.exec(src.slice(i, i + 5));
    if (pre && (pre[1] || /['"]/.test(c))) {
      const prefixo = (pre[1] || '').toLowerCase(), aspas = pre[2], bruto = prefixo.includes('r');
      if (prefixo.includes('b')) throw new ErroPython('SyntaxError', 'bytes (b"...") não são suportados', linha, true);
      let j = i + (pre[1] || '').length + aspas.length, corpo = '';
      const l0 = linha;
      for (;;) {
        if (j >= n) throw new ErroPython('SyntaxError', 'texto entre aspas sem fechar', l0);
        if (src.startsWith(aspas, j)) { j += aspas.length; break; }
        if (src[j] === '\\' && j + 1 < n) { corpo += src[j] + src[j + 1]; if (src[j + 1] === '\n') linha++; j += 2; continue; }
        if (src[j] === '\n') { if (aspas.length === 1) throw new ErroPython('SyntaxError', 'texto entre aspas sem fechar', l0); linha++; }
        corpo += src[j++];
      }
      T.push({ t: prefixo.includes('f') ? 'fstr' : 'str', v: prefixo.includes('f') ? corpo : (bruto ? corpo : desescapar(corpo, l0)), bruto, l: l0 });
      i = j; continue;
    }
    const num = /^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?)/.exec(src.slice(i, i + 40));
    if (num && (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || '')))) {
      const txt = num[1].replace(/_/g, '');
      const v = /^0[bB]/.test(txt) ? parseInt(txt.slice(2), 2) : /^0[oO]/.test(txt) ? parseInt(txt.slice(2), 8) : /^0[xX]/.test(txt) ? parseInt(txt, 16) : parseFloat(txt);
      add('num', v); i += num[1].length;
      if (/[A-Za-z_]/.test(src[i] || '')) throw new ErroPython('SyntaxError', 'número seguido de letras', linha);
      continue;
    }
    const nome = /^[A-Za-z_\u00C0-\uFFFF][\w\u00C0-\uFFFF]*/.exec(src.slice(i, i + 80));
    if (nome) { add('nome', nome[0]); i += nome[0].length; continue; }
    const op = OPERADORES.find(o => src.startsWith(o, i));
    if (!op) throw new ErroPython('SyntaxError', 'caractere inválido "' + c + '"', linha);
    if ('([{'.includes(op)) br++; else if (')]}'.includes(op)) { br--; if (br < 0) throw new ErroPython('SyntaxError', 'parêntese ou colchete fechado sem ter sido aberto', linha); }
    add('op', op); i += op.length;
  }
  if (br > 0) throw new ErroPython('SyntaxError', 'parêntese, colchete ou chave sem fechar', linha);
  if (T.length && T[T.length - 1].t !== 'nl') add('nl');
  while (pilha.length > 1) { pilha.pop(); add('ded'); }
  add('fim');
  return T;
}
