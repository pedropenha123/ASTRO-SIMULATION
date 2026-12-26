/* ===== Python: base do analisador sintático (ajudantes de tokens e expressões). ===== */
import { ErroPython, tokenizar } from './lexico.js';

export const RESERVADAS = new Set(['and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield']);
const COMPARADORES = new Set(['<', '>', '==', '!=', '<=', '>=']);
export const AUMENTADOS = new Set(['+=', '-=', '*=', '/=', '//=', '%=', '**=', '&=', '|=', '^=', '<<=', '>>=']);

/* um nó (ou lista de nós, ou item de argumentos) contém um "await"? */
export const tem = x => !!x && (x.aw === true || (Array.isArray(x) ? x.some(tem) : x.k === undefined && typeof x === 'object' && Object.values(x).some(tem)));

export class ParserBase {
  constructor(tokens) { this.T = tokens; this.p = 0; this.escopos = [{ locais: new Set(), globais: new Set(), async: false, lacos: 0, modulo: true }]; }

  ve() { return this.T[this.p]; }
  prox() { return this.T[this.p++]; }
  ehOp(v) { const t = this.T[this.p]; return t.t === 'op' && t.v === v; }
  ehPal(v) { const t = this.T[this.p]; return t.t === 'nome' && t.v === v; }
  aceitaOp(v) { if (this.ehOp(v)) { this.p++; return true; } return false; }
  aceitaPal(v) { if (this.ehPal(v)) { this.p++; return true; } return false; }
  erro(msg, t) { t = t || this.ve(); return new ErroPython('SyntaxError', msg, t.l); }
  exigeOp(v, msg) { if (!this.aceitaOp(v)) throw this.erro(msg || 'esperava "' + v + '"'); }
  exigePal(v) { if (!this.aceitaPal(v)) throw this.erro('esperava "' + v + '"'); }
  nomeSimples() { const t = this.prox(); if (t.t !== 'nome' || RESERVADAS.has(t.v)) throw this.erro('esperava um nome', t); return t.v; }
  esc() { return this.escopos[this.escopos.length - 1]; }
  local(nome) { this.esc().locais.add(nome); }


  alvoFor() {
    const itens = [];
    do { itens.push(this.alvoValido(this.postfixo())); } while (this.aceitaOp(',') && !this.ehPal('in'));
    return itens.length === 1 ? itens[0] : { k: 'tupla', itens, l: itens[0].l };
  }

  alvoValido(no) {
    if (no.k === 'nome') { this.local(no.v); return no; }
    if (no.k === 'attr' || no.k === 'sub') return no;
    if (no.k === 'tupla' || no.k === 'lista') { no.itens.forEach(q => this.alvoValido(q)); return no; }
    throw new ErroPython('SyntaxError', 'não dá para atribuir a esta expressão', no.l);
  }

  parametros(fim) {
    const ps = [];
    while (!this.ehOp(fim)) {
      if (this.ehOp('**')) throw new ErroPython('SyntaxError', 'parâmetros "**nome" não são suportados pelo simulador', this.ve().l, true);
      let estrela = false;
      if (this.aceitaOp('*')) { estrela = true; if (this.ehOp(',') || this.ehOp(fim)) throw new ErroPython('SyntaxError', 'parâmetros só por nome (um "*" sozinho) não são suportados', this.ve().l, true); }
      const n = this.nomeSimples();
      if (fim === ')' && this.aceitaOp(':')) this.teste();            // anotação de tipo: ignorada
      let padrao = null;
      if (this.aceitaOp('=')) padrao = this.teste();
      ps.push({ n, padrao, estrela }); this.local(n);
      if (!this.aceitaOp(',')) break;
    }
    return ps;
  }

  /* ---------- expressões ---------- */
  no(k, l, props) { const n = Object.assign({ k, l }, props); n.aw = tem(Object.values(props)); return n; }

  exprLista() {
    const l = this.ve().l, e = this.teste();
    if (!this.ehOp(',')) return e;
    const itens = [e];
    while (this.aceitaOp(',')) { const t = this.ve(); if (t.t === 'nl' || t.t === 'fim' || (t.t === 'op' && (t.v === '=' || t.v === ')' || AUMENTADOS.has(t.v)))) break; itens.push(this.teste()); }
    return this.no('tupla', l, { itens });
  }

  teste() {
    const t = this.ve();
    if (t.t === 'nome' && t.v === 'lambda') return this.lambda();
    const a = this.ou();
    if (this.ehPal('if')) {
      this.p++;
      const c = this.ou(); this.exigePal('else');
      const b = this.teste();
      if (tem(a) || tem(b)) throw new ErroPython('SyntaxError', '"await" dentro de "x if c else y" não é suportado: guarde o resultado numa variável antes', t.l, true);
      return this.no('tern', t.l, { c, a, b });
    }
    return a;
  }

  lambda() {
    const l = this.prox().l;
    this.escopos.push({ locais: new Set(), globais: new Set(), async: false, lacos: 0 });
    const params = this.parametros(':');
    this.exigeOp(':');
    const corpo = this.teste();
    this.escopos.pop();
    return { k: 'lambda', l, params, corpo, aw: false };
  }

  ou() {
    let a = this.e();
    while (this.ehPal('or')) { const l = this.prox().l, b = this.e(); if (tem(b)) throw this.semAwaitCurto(l); a = this.no('logico', l, { op: 'or', a, b }); }
    return a;
  }

  e() {
    let a = this.nao();
    while (this.ehPal('and')) { const l = this.prox().l, b = this.nao(); if (tem(b)) throw this.semAwaitCurto(l); a = this.no('logico', l, { op: 'and', a, b }); }
    return a;
  }

  semAwaitCurto(l) { return new ErroPython('SyntaxError', '"await" à direita de "and"/"or" não é suportado: guarde o resultado numa variável antes', l, true); }

  nao() {
    if (this.ehPal('not')) { const l = this.prox().l; return this.no('un', l, { op: 'not', a: this.nao() }); }
    return this.comparacao();
  }

  comparacao() {
    const l = this.ve().l, a = this.bitOu(), ops = [], vs = [];
    for (;;) {
      const t = this.ve();
      if (t.t === 'op' && COMPARADORES.has(t.v)) { this.p++; ops.push(t.v); } else if (t.t === 'nome' && t.v === 'in') { this.p++; ops.push('in'); } else if (t.t === 'nome' && t.v === 'not' && this.T[this.p + 1].t === 'nome' && this.T[this.p + 1].v === 'in') { this.p += 2; ops.push('not in'); } else if (t.t === 'nome' && t.v === 'is') { this.p++; ops.push(this.aceitaPal('not') ? 'is not' : 'is'); } else break;
      vs.push(this.bitOu());
    }
    return ops.length ? this.no('cmp', l, { a, ops, vs }) : a;
  }

  binario(proximo, ops) {
    let a = proximo.call(this);
    while (this.ve().t === 'op' && ops.includes(this.ve().v)) { const t = this.prox(); a = this.no('bin', t.l, { op: t.v, a, b: proximo.call(this) }); }
    return a;
  }

  bitOu() { return this.binario(this.bitXou, ['|']); }
  bitXou() { return this.binario(this.bitE, ['^']); }
  bitE() { return this.binario(this.deslocar, ['&']); }
  deslocar() { return this.binario(this.soma, ['<<', '>>']); }
  soma() { return this.binario(this.termo, ['+', '-']); }
  termo() { return this.binario(this.fator, ['*', '/', '//', '%', '@']); }

  fator() {
    const t = this.ve();
    if (t.t === 'op' && (t.v === '-' || t.v === '+' || t.v === '~')) { this.p++; return this.no('un', t.l, { op: t.v, a: this.fator() }); }
    return this.potencia();
  }

  potencia() {
    const a = this.espera();
    if (this.ehOp('**')) { const l = this.prox().l; return this.no('bin', l, { op: '**', a, b: this.fator() }); }
    return a;
  }

  espera() {
    if (this.ehPal('await')) {
      const t = this.prox();
      if (!this.esc().async) throw new ErroPython('SyntaxError', '"await" fora de uma função "async def"', t.l);
      return { k: 'await', l: t.l, e: this.postfixo(), aw: true };
    }
    return this.postfixo();
  }

  postfixo() {
    let a = this.atomo();
    for (;;) {
      const t = this.ve();
      if (t.t !== 'op') break;
      if (t.v === '.') { this.p++; a = this.no('attr', t.l, { o: a, n: this.nomeAtributo() }); } else if (t.v === '(') { this.p++; a = this.chamada(a, t.l); } else if (t.v === '[') { this.p++; a = this.no('sub', t.l, { o: a, i: this.indice() }); this.exigeOp(']'); } else break;
    }
    return a;
  }

  nomeAtributo() { const t = this.prox(); if (t.t !== 'nome') throw this.erro('esperava o nome de um atributo', t); return t.v; }

  chamada(f, l) {
    const args = [], kw = [];
    while (!this.ehOp(')')) {
      const t = this.ve();
      if (t.t === 'op' && t.v === '**') throw new ErroPython('SyntaxError', 'argumentos "**dicionário" não são suportados pelo simulador', t.l, true);
      if (this.aceitaOp('*')) args.push({ v: this.teste(), estrela: true });
      else if (t.t === 'nome' && this.T[this.p + 1].t === 'op' && this.T[this.p + 1].v === '=' && !RESERVADAS.has(t.v)) { this.p += 2; kw.push({ n: t.v, v: this.teste() }); } else {
        const v = this.teste();
        if (this.ehPal('for')) args.push({ v: this.compreensao(v, 'lista', t.l) }); else args.push({ v });
      }
      if (!this.aceitaOp(',')) break;
    }
    this.exigeOp(')', 'falta fechar o parêntese da chamada');
    return this.no('chamar', l, { f, args, kw });
  }

  indice() {
    const l = this.ve().l, partes = [null]; let fatia = false;
    for (;;) {
      if (this.ehOp(']')) break;
      if (this.aceitaOp(':')) { fatia = true; partes.push(null); continue; }
      const e = this.teste();
      if (partes[partes.length - 1] !== null) throw this.erro('índice inválido');
      partes[partes.length - 1] = e;
      if (this.ehOp(',')) { const itens = [e]; while (this.aceitaOp(',')) { if (this.ehOp(']')) break; itens.push(this.teste()); } return this.no('tupla', l, { itens }); }
      if (!this.ehOp(':')) break;
    }
    if (!fatia) return partes[0];
    return this.no('fatia', l, { a: partes[0], b: partes[1] || null, c: partes[2] || null });
  }

  /* a variável de uma compreensão não vira variável local da função que a contém */
  alvoComp() {
    const e = this.esc(), guardado = e.locais;
    e.locais = new Set();
    try { return this.alvoFor(); } finally { e.locais = guardado; }
  }

  compreensao(e, tipo, l) {
    const fors = [];
    while (this.aceitaPal('for')) {
      const alvo = this.alvoComp(); this.exigePal('in');
      const iter = this.ou(), conds = [];
      while (this.aceitaPal('if')) conds.push(this.ou());
      fors.push({ alvo, iter, conds });
    }
    if (tem(e) || tem(fors)) throw new ErroPython('SyntaxError', '"await" dentro de uma compreensão de lista não é suportado', l, true);
    return { k: 'comp', l, e, fors, tipo, aw: false };
  }

  atomo() {
    const t = this.prox();
    switch (t.t) {
      case 'num': return { k: 'num', l: t.l, v: t.v, aw: false };
      case 'str': {
        let v = t.v;
        while (this.ve().t === 'str') v += this.prox().v;
        return { k: 'str', l: t.l, v, aw: false };
      }
      case 'fstr': return this.textoF(t);
      case 'nome': {
        if (t.v === 'True') return { k: 'const', l: t.l, v: true, aw: false };
        if (t.v === 'False') return { k: 'const', l: t.l, v: false, aw: false };
        if (t.v === 'None') return { k: 'const', l: t.l, v: null, aw: false };
        if (t.v === 'lambda') { this.p--; return this.lambda(); }
        if (RESERVADAS.has(t.v)) throw this.erro('"' + t.v + '" é uma palavra reservada e não pode ser usada aqui', t);
        return { k: 'nome', l: t.l, v: t.v, aw: false };
      }
      case 'op': {
        if (t.v === '(') {
          if (this.aceitaOp(')')) return this.no('tupla', t.l, { itens: [] });
          const e = this.teste();
          if (this.ehPal('for')) { const c = this.compreensao(e, 'lista', t.l); this.exigeOp(')'); return c; }
          if (this.ehOp(',')) {
            const itens = [e];
            while (this.aceitaOp(',')) { if (this.ehOp(')')) break; itens.push(this.teste()); }
            this.exigeOp(')', 'falta fechar o parêntese');
            return this.no('tupla', t.l, { itens });
          }
          this.exigeOp(')', 'falta fechar o parêntese');
          return e;
        }
        if (t.v === '[') {
          if (this.aceitaOp(']')) return this.no('lista', t.l, { itens: [] });
          const e = this.teste();
          if (this.ehPal('for')) { const c = this.compreensao(e, 'lista', t.l); this.exigeOp(']'); return c; }
          const itens = [e];
          while (this.aceitaOp(',')) { if (this.ehOp(']')) break; itens.push(this.teste()); }
          this.exigeOp(']', 'falta fechar o colchete');
          return this.no('lista', t.l, { itens });
        }
        if (t.v === '{') {
          const pares = [];
          while (!this.ehOp('}')) {
            const c = this.teste();
            if (!this.ehOp(':')) throw new ErroPython('SyntaxError', 'conjuntos (set) não são suportados pelo simulador; use lista ou dicionário', t.l, true);
            this.p++; pares.push({ c, v: this.teste() });
            if (!this.aceitaOp(',')) break;
          }
          this.exigeOp('}', 'falta fechar a chave');
          return this.no('dic', t.l, { pares });
        }
        throw this.erro('símbolo "' + t.v + '" inesperado', t);
      }
      case 'nl': case 'fim': throw this.erro('a expressão está incompleta', t);
      default: throw this.erro('não entendi este trecho', t);
    }
  }

  /* f"texto {expressão:formato}" -> partes */
  textoF(t) {
    const s = t.v, partes = []; let i = 0, lit = '';
    const solta = txt => { const p = new this.constructor(tokenizar(txt, t.l)); const e = p.teste(); if (p.ve().t !== 'nl' && p.ve().t !== 'fim') throw new ErroPython('SyntaxError', 'expressão inválida dentro do f-string: {' + txt + '}', t.l); return e; };
    const texto = x => t.bruto ? x : x.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\\\/g, '\\').replace(/\\'/g, "'").replace(/\\"/g, '"');
    while (i < s.length) {
      const c = s[i];
      if (c === '{' && s[i + 1] === '{') { lit += '{'; i += 2; continue; }
      if (c === '}' && s[i + 1] === '}') { lit += '}'; i += 2; continue; }
      if (c === '}') throw new ErroPython('SyntaxError', 'f-string com "}" sozinho', t.l);
      if (c !== '{') { lit += c; i++; continue; }
      if (lit) { partes.push(texto(lit)); lit = ''; }
      let j = i + 1, prof = 0, q = null, fimExpr = -1, conv = null, spec = null, fimCampo = -1;
      for (; j < s.length; j++) {
        const d = s[j];
        if (q) { if (d === q) q = null; continue; }
        if (d === '"' || d === "'") { q = d; continue; }
        if ('([{'.includes(d)) prof++;
        else if (')]'.includes(d)) prof--;
        else if (d === '}') { if (prof === 0) { fimExpr = fimExpr < 0 ? j : fimExpr; fimCampo = j; break; } prof--; } else if (prof === 0 && d === '!' && s[j + 1] !== '=' && fimExpr < 0) { fimExpr = j; conv = s[j + 1]; j++; } else if (prof === 0 && d === ':' && fimExpr < 0) { fimExpr = j; let pr = 0; let k = j + 1; for (; k < s.length; k++) { if (s[k] === '{') pr++; else if (s[k] === '}') { if (pr === 0) break; pr--; } } spec = s.slice(j + 1, k); j = k - 1; } else if (prof === 0 && d === ':' && fimExpr >= 0 && spec === null) { /* ":" depois de "!r" */ let k = j + 1; for (; k < s.length && s[k] !== '}'; k++); spec = s.slice(j + 1, k); j = k - 1; }
      }
      if (fimCampo < 0) throw new ErroPython('SyntaxError', 'f-string com "{" sem fechar', t.l);
      const expr = s.slice(i + 1, fimExpr).trim();
      if (!expr) throw new ErroPython('SyntaxError', 'f-string com {} vazio', t.l);
      partes.push({ e: solta(expr), conv, spec: spec === null ? null : (spec.includes('{') ? this.textoF({ t: 'fstr', v: spec, l: t.l, bruto: true }) : spec) });
      i = fimCampo + 1;
    }
    if (lit) partes.push(texto(lit));
    return { k: 'fstr', l: t.l, partes, aw: false };
  }
}
