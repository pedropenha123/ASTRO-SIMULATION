/* ===== Python: analisador sintático dos comandos (tokens -> árvore). Cobre o subconjunto que o simulador executa. ===== */
import { ErroPython, tokenizar } from './lexico.js';
import { AUMENTADOS, ParserBase, RESERVADAS, tem } from './expressoes.js';

const NAO_SUPORTADAS = { with: 'o comando "with"', yield: '"yield" (geradores)', match: 'o comando "match"' };

class Parser extends ParserBase {
  /* ---------- comandos ---------- */
  programa() {
    const corpo = [];
    while (this.ve().t !== 'fim') { if (this.ve().t === 'nl') { this.p++; continue; } this.declaracao(corpo); }
    return { k: 'modulo', corpo };
  }

  bloco() {
    this.exigeOp(':', 'falta ":" no fim da linha');
    const corpo = [];
    if (this.ve().t === 'nl') {
      this.p++;
      if (this.ve().t !== 'ind') throw this.erro('esperava um bloco indentado');
      this.p++;
      while (this.ve().t !== 'ded' && this.ve().t !== 'fim') { if (this.ve().t === 'nl') { this.p++; continue; } this.declaracao(corpo); }
      if (this.ve().t === 'ded') this.p++;
    } else this.simples(corpo);
    if (!corpo.length) throw this.erro('bloco vazio (use "pass")');
    return corpo;
  }

  declaracao(saida) {
    const t = this.ve();
    if (t.t === 'ind') throw this.erro('indentação a mais, sem um bloco acima', t);
    if (t.t === 'op' && t.v === '@') throw new ErroPython('SyntaxError', 'decoradores (@) não são suportados pelo simulador', t.l, true);
    if (t.t === 'nome') {
      if (NAO_SUPORTADAS[t.v] && t.v !== 'match') throw new ErroPython('SyntaxError', NAO_SUPORTADAS[t.v] + ' não é suportado pelo simulador', t.l, true);
      switch (t.v) {
        case 'if': return void saida.push(this.se());
        case 'while': return void saida.push(this.enquanto());
        case 'for': return void saida.push(this.para());
        case 'def': return void saida.push(this.funcao(false));
        case 'class': return void saida.push(this.classe());
        case 'try': return void saida.push(this.tentar());
        case 'async': {
          this.p++;
          if (!this.ehPal('def')) throw new ErroPython('SyntaxError', '"async for" e "async with" não são suportados pelo simulador', t.l, true);
          return void saida.push(this.funcao(true));
        }
        default:
      }
    }
    this.simples(saida);
  }

  simples(saida) {
    for (;;) {
      saida.push(this.pequeno());
      if (this.aceitaOp(';')) { if (this.ve().t === 'nl') break; continue; }
      break;
    }
    if (this.ve().t !== 'nl' && this.ve().t !== 'fim') throw this.erro('há algo a mais no fim desta linha');
    if (this.ve().t === 'nl') this.p++;
  }

  se() {
    const l = this.prox().l, ramos = [];
    ramos.push({ c: this.teste(), b: this.bloco() });
    let senao = null;
    for (;;) {
      if (this.ehPal('elif')) { this.p++; ramos.push({ c: this.teste(), b: this.bloco() }); } else if (this.ehPal('else')) { this.p++; senao = this.bloco(); break; } else break;
    }
    return { k: 'se', l, ramos, senao };
  }

  laco(fn) { const e = this.esc(); e.lacos++; try { return fn(); } finally { e.lacos--; } }

  enquanto() {
    const l = this.prox().l, c = this.teste();
    const b = this.laco(() => this.bloco());
    let senao = null; if (this.aceitaPal('else')) senao = this.bloco();
    return { k: 'enquanto', l, c, b, senao };
  }

  para() {
    const l = this.prox().l, alvo = this.alvoFor();
    this.exigePal('in');
    const iter = this.exprLista();
    const b = this.laco(() => this.bloco());
    let senao = null; if (this.aceitaPal('else')) senao = this.bloco();
    return { k: 'para', l, alvo, iter, b, senao };
  }

  funcao(assinc) {
    const l = this.prox().l, nome = this.nomeSimples();
    this.local(nome);
    const esc = { locais: new Set(), globais: new Set(), async: assinc, lacos: 0 };
    this.escopos.push(esc);
    this.exigeOp('(');
    const params = this.parametros(')');
    this.exigeOp(')');
    if (this.aceitaOp('->')) this.teste();
    const corpo = this.bloco();
    this.escopos.pop();
    for (const g of esc.globais) esc.locais.delete(g);
    if (esc.externas) for (const g of esc.externas) esc.locais.delete(g);
    return { k: 'def', l, nome, params, corpo, assinc, locais: esc.locais, globais: esc.globais, externas: esc.externas || null };
  }

  classe() {
    const l = this.prox().l, nome = this.nomeSimples();
    this.local(nome);
    let bases = [];
    if (this.aceitaOp('(')) { while (!this.ehOp(')')) { bases.push(this.teste()); if (!this.aceitaOp(',')) break; } this.exigeOp(')'); }
    this.escopos.push({ locais: new Set(), globais: new Set(), async: false, lacos: 0 });
    const corpo = this.bloco();
    this.escopos.pop();
    return { k: 'classe', l, nome, bases, corpo };
  }

  tentar() {
    const l = this.prox().l, corpo = this.bloco(), tratadores = [];
    let senao = null, finalmente = null;
    while (this.ehPal('except')) {
      const tl = this.prox().l; let tipo = null, nome = null;
      if (!this.ehOp(':')) { tipo = this.teste(); if (this.aceitaPal('as')) { nome = this.nomeSimples(); this.local(nome); } }
      tratadores.push({ tipo, nome, b: this.bloco(), l: tl });
    }
    if (tratadores.length && this.aceitaPal('else')) senao = this.bloco();
    if (this.aceitaPal('finally')) finalmente = this.bloco();
    if (!tratadores.length && !finalmente) throw this.erro('"try" precisa de "except" ou "finally"');
    return { k: 'tentar', l, corpo, tratadores, senao, finalmente };
  }

  pequeno() {
    const t = this.ve(), l = t.l;
    if (t.t === 'nome') {
      switch (t.v) {
        case 'pass': this.p++; return { k: 'pass', l };
        case 'break': case 'continue':
          this.p++;
          if (!this.esc().lacos) throw new ErroPython('SyntaxError', '"' + t.v + '" fora de um laço', l);
          return { k: t.v, l };
        case 'return': {
          this.p++;
          if (this.esc().modulo) throw new ErroPython('SyntaxError', '"return" fora de uma função', l);
          const fimLinha = this.ve().t === 'nl' || this.ve().t === 'fim' || this.ehOp(';');
          const v = fimLinha ? null : this.exprLista();
          return { k: 'retornar', l, v, aw: tem(v) };
        }
        case 'raise': {
          this.p++;
          const fimLinha = this.ve().t === 'nl' || this.ve().t === 'fim';
          const v = fimLinha ? null : this.teste();
          if (v && this.aceitaPal('from')) this.teste();
          return { k: 'lancar', l, v };
        }
        case 'global': case 'nonlocal': {
          this.p++;
          const nomes = [this.nomeSimples()];
          while (this.aceitaOp(',')) nomes.push(this.nomeSimples());
          const e = this.esc();
          if (!e.modulo) nomes.forEach(n => { if (t.v === 'global') e.globais.add(n); else e.externas = (e.externas || new Set()).add(n); });
          return { k: 'global', l, nomes, nonlocal: t.v === 'nonlocal' };
        }
        case 'import': {
          this.p++;
          const itens = [];
          do {
            let m = this.nomeSimples();
            while (this.aceitaOp('.')) m += '.' + this.nomeSimples();
            const como = this.aceitaPal('as') ? this.nomeSimples() : m.split('.')[0];
            this.local(como); itens.push({ m, como });
          } while (this.aceitaOp(','));
          return { k: 'importar', l, itens };
        }
        case 'from': {
          this.p++;
          let m = this.nomeSimples();
          while (this.aceitaOp('.')) m += '.' + this.nomeSimples();
          this.exigePal('import');
          if (this.ehOp('*')) throw new ErroPython('SyntaxError', '"from ... import *" não é suportado: liste os nomes', l, true);
          const par = this.aceitaOp('(');
          const itens = [];
          do {
            if (par && this.ehOp(')')) break;
            const n = this.nomeSimples(), como = this.aceitaPal('as') ? this.nomeSimples() : n;
            this.local(como); itens.push({ n, como });
          } while (this.aceitaOp(','));
          if (par) this.exigeOp(')');
          return { k: 'de', l, m, itens };
        }
        case 'assert': { this.p++; const c = this.teste(); const msg = this.aceitaOp(',') ? this.teste() : null; return { k: 'assegurar', l, c, msg }; }
        case 'del': {
          this.p++;
          const alvos = [this.postfixo()]; while (this.aceitaOp(',')) alvos.push(this.postfixo());
          return { k: 'apagar', l, alvos };
        }
        default:
      }
    }
    const e = this.exprLista();
    if (this.ehOp('=')) {
      const alvos = [this.alvoValido(e)]; let v = null;
      while (this.aceitaOp('=')) { const x = this.exprLista(); if (this.ehOp('=')) alvos.push(this.alvoValido(x)); else v = x; }
      return { k: 'atrib', l, alvos, v, aw: tem(v) };
    }
    if (this.ve().t === 'op' && AUMENTADOS.has(this.ve().v)) {
      const op = this.prox().v.slice(0, -1);
      if (e.k !== 'nome' && e.k !== 'attr' && e.k !== 'sub') throw new ErroPython('SyntaxError', 'não dá para usar "' + op + '=" nesta expressão', l);
      if (e.k === 'nome') this.local(e.v);
      const v = this.exprLista();
      return { k: 'aug', l, op, alvo: e, v, aw: tem(v) || tem(e) };
    }
    if (this.ehOp(':') && e.k === 'nome') {                         // anotação de tipo: x: int = 5
      this.p++; this.teste(); this.local(e.v);
      if (this.aceitaOp('=')) { const v = this.exprLista(); return { k: 'atrib', l, alvos: [e], v, aw: tem(v) }; }
      return { k: 'pass', l };
    }
    return { k: 'expr', l, e, aw: tem(e) };
  }
}

export function analisarSintaxe(codigo) {
  const p = new Parser(tokenizar(codigo));
  return p.programa();
}
