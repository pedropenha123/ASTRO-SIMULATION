/* ===== Python: o avaliador. Comandos são geradores: cada "await" devolve o controle ao passo do simulador. ===== */
import { FIM } from '../auxiliares.js';
import { metodosComandos } from './comandos.js';
import { criarPadroes, chaveDic, metodoDe, moduloMath, moduloRandom, moduloTime, paraArray } from './padroes.js';
import { ClassePy, Corotina, Corrida, EXC, Escopo, FuncaoPy, InstPy, Intervalo, Metodo, Modulo, PyLancar, ehInstancia, ehNum, estadoLinha, formatar, formatoPorcento, igual, lancar, novaExcecao, operar, ordem, texto, tipoDe, tupla, verdade } from './valores.js';

const LIMITE_PASSOS = 300000;       // por passo do simulador: acima disso o programa não devolveu o controle (falta "await")
const LIMITE_CHAMADAS = 60;
const tem = Object.prototype.hasOwnProperty;

class Super { constructor(inst, cls) { this.inst = inst; this.cls = cls; } }

/* partes de uma fatia: [início, fim, passo] já resolvidas para índices */
function indicesDaFatia(n, a, b, c) {
  const passo = c === null ? 1 : c;
  if (passo === 0) throw lancar('ValueError', 'o passo da fatia não pode ser 0');
  const norm = (x, padrao, min, max) => { if (x === null) return padrao; x = Math.trunc(x); if (x < 0) x += n; return Math.max(min, Math.min(max, x)); };
  const r = [];
  if (passo > 0) { for (let i = norm(a, 0, 0, n); i < norm(b, n, 0, n); i += passo) r.push(i); } else { for (let i = norm(a, n - 1, -1, n - 1); i > norm(b, -1, -1, n - 1); i += passo) r.push(i); }
  return r;
}

export class Interprete {
  constructor(sim, modulosExtras) {
    this.sim = sim;
    this.gancho = (inst, rep) => {
      const m = this.acharClasse(inst.cls, rep ? '__repr__' : '__str__') || (rep ? null : this.acharClasse(inst.cls, '__repr__'));
      return m ? this.texto(this.chamar(new Metodo(m, inst), [])) : undefined;
    };
    this.padroes = criarPadroes(this);
    this.modulos = Object.assign({ math: moduloMath(), time: moduloTime(sim), random: moduloRandom(sim) }, modulosExtras);
    this.global = new Escopo(null);
    this.prof = 0; this.excAtual = null;
  }

  texto(v, rep) { return texto(v, !!rep, this.gancho); }
  operar(op, a, b) { return operar(op, a, b, (f, x) => formatoPorcento(f, x, this.gancho)); }
  guardar() { if (++this.sim.guarda > LIMITE_PASSOS) throw lancar('RuntimeError', 'o programa ficou num laço sem devolver o controle ao robô. Coloque um "await runloop.sleep_ms(...)" dentro do laço'); }

  /* ---------- nomes e atributos ---------- */
  buscar(nome, esc) {
    if (esc.v.has(nome)) return esc.v.get(nome);
    if (esc.locais && esc.locais.has(nome)) throw lancar('UnboundLocalError', "a variável local '" + nome + "' foi usada antes de receber um valor. Se ela é global, escreva \"global " + nome + '" no começo da função');
    for (let e = esc.pai; e; e = e.pai) if (e.v.has(nome)) return e.v.get(nome);
    if (tem.call(this.padroes, nome)) return this.padroes[nome];
    throw lancar('NameError', "o nome '" + nome + "' não existe (erro de digitação, falta de um import ou uso antes de criar)");
  }

  atribuirNome(nome, v, esc) {
    if (esc.globais && esc.globais.has(nome)) { this.global.v.set(nome, v); return; }
    if (esc.externas && esc.externas.has(nome)) { for (let e = esc.pai; e; e = e.pai) if (e.v.has(nome)) { e.v.set(nome, v); return; } }
    esc.v.set(nome, v);
  }

  acharClasse(cls, nome) { for (const c of cls.mro()) if (c.attrs.has(nome)) return c.attrs.get(nome); return null; }

  getattr(o, nome) {
    if (o instanceof InstPy) {
      if (o.attrs.has(nome)) return o.attrs.get(nome);
      const c = this.acharClasse(o.cls, nome);
      if (c !== null) return c instanceof FuncaoPy ? new Metodo(c, o) : c;
    } else if (o instanceof Modulo) {
      if (tem.call(o.attrs, nome)) return o.attrs[nome];
      throw lancar('AttributeError', "o módulo '" + o.nome + "' não tem '" + nome + "' neste simulador");
    } else if (o instanceof ClassePy) {
      if (nome === '__name__') return o.nome;
      const c = this.acharClasse(o, nome);
      if (c !== null) return c;
    } else if (o instanceof Super) {
      const mro = o.inst.cls.mro();
      for (const c of mro.slice(mro.indexOf(o.cls) + 1)) if (c.attrs.has(nome)) { const f = c.attrs.get(nome); return f instanceof FuncaoPy ? new Metodo(f, o.inst) : f; }
      if (nome === '__init__') return a => { if (ehInstancia(o.inst, EXC.BaseException)) o.inst.attrs.set('args', tupla(a.slice())); return null; };
    } else {
      const m = metodoDe(o, nome);
      if (m) return (a, kw) => m(o, a, kw, this);
    }
    throw lancar('AttributeError', "'" + tipoDe(o) + "' não tem o atributo '" + nome + "'");
  }

  setattr(o, nome, v) {
    if (o instanceof InstPy) o.attrs.set(nome, v);
    else if (o instanceof ClassePy) o.attrs.set(nome, v);
    else throw lancar('AttributeError', "não dá para criar o atributo '" + nome + "' em " + tipoDe(o));
  }

  getitem(o, i) {
    if (Array.isArray(o) || typeof o === 'string') {
      if (!ehNum(i) || !Number.isInteger(+i)) throw lancar('TypeError', 'o índice precisa ser um número inteiro (veio ' + tipoDe(i) + ')');
      let k = +i; if (k < 0) k += o.length;
      if (k < 0 || k >= o.length) throw lancar('IndexError', 'índice ' + i + ' fora do limite (tamanho ' + o.length + ')');
      return o[k];
    }
    if (o instanceof Map) { const k = chaveDic(i); if (!o.has(k)) throw lancar('KeyError', texto(i, true)); return o.get(k); }
    if (o instanceof Intervalo) return this.getitem(paraArray(o), i);
    throw lancar('TypeError', "'" + tipoDe(o) + "' não aceita índice [...]");
  }

  fatiar(o, f) {
    if (!(Array.isArray(o) || typeof o === 'string')) throw lancar('TypeError', "'" + tipoDe(o) + "' não aceita fatia [a:b]");
    const idx = indicesDaFatia(o.length, f.a, f.b, f.c);
    if (typeof o === 'string') return idx.map(i => o[i]).join('');
    const r = idx.map(i => o[i]); if (o.tp) r.tp = true; return r;
  }

  setitem(o, i, v) {
    if (Array.isArray(o) && !o.tp) {
      if (!ehNum(i) || !Number.isInteger(+i)) throw lancar('TypeError', 'o índice precisa ser um número inteiro');
      let k = +i; if (k < 0) k += o.length;
      if (k < 0 || k >= o.length) throw lancar('IndexError', 'atribuição fora do limite da lista');
      o[k] = v; return;
    }
    if (o instanceof Map) { o.set(chaveDic(i), v); return; }
    throw lancar('TypeError', "'" + tipoDe(o) + "' não aceita atribuição por índice");
  }

  atribuir(alvo, v, esc) {
    switch (alvo.k) {
      case 'nome': this.atribuirNome(alvo.v, v, esc); return;
      case 'attr': this.setattr(this.ev(alvo.o, esc), alvo.n, v); return;
      case 'sub': { if (alvo.i.k === 'fatia') throw lancar('NotImplementedError', 'atribuir a uma fatia (x[a:b] = ...) não é suportado'); this.setitem(this.ev(alvo.o, esc), this.ev(alvo.i, esc), v); return; }
      default: {
        const itens = paraArray(v);
        if (itens.length !== alvo.itens.length) throw lancar('ValueError', 'esperava desempacotar ' + alvo.itens.length + ' valores, mas vieram ' + itens.length);
        alvo.itens.forEach((a, i) => this.atribuir(a, itens[i], esc));
      }
    }
  }

  /* ---------- chamadas ---------- */
  chamar(f, args, kw) {
    if (typeof f === 'function') return f(args, kw || null);
    if (f instanceof Metodo) return this.chamar(f.f, [f.self].concat(args), kw);
    if (f instanceof FuncaoPy) {
      const esc = this.preparar(f, args, kw);
      if (f.no.assinc) return new Corotina(this.corpo(f.no, esc));
      if (++this.prof > LIMITE_CHAMADAS) { this.prof = 0; throw lancar('RecursionError', 'chamadas de função demais umas dentro das outras (recursão sem fim?)'); }
      try { return this.correr(this.corpo(f.no, esc)); } finally { this.prof = Math.max(0, this.prof - 1); }
    }
    if (f instanceof ClassePy) return this.instanciar(f, args, kw);
    throw lancar('TypeError', "'" + tipoDe(f) + "' não é uma função (não dá para chamar com parênteses)");
  }

  correr(gen) {
    const r = gen.next();
    if (!r.done) throw lancar('RuntimeError', 'uma função comum tentou esperar; use "async def"');
    return r.value;
  }

  *corpo(no, esc) { const r = yield* this.bloco(no.corpo, esc); return r && r.k === 'ret' ? r.v : null; }

  preparar(f, args, kw) {
    const no = f.no, esc = new Escopo(f.env, no.locais, no.globais);
    esc.externas = no.externas; esc.classe = f.classe; esc.self = args[0];
    this.guardar();
    const ps = no.params; let i = 0;
    for (let k = 0; k < ps.length; k++) {
      const p = ps[k];
      if (p.estrela) { esc.v.set(p.n, tupla(args.slice(i))); i = args.length; continue; }
      if (i < args.length) { esc.v.set(p.n, args[i++]); if (kw && tem.call(kw, p.n)) throw lancar('TypeError', no.nome + '() recebeu "' + p.n + '" duas vezes'); } else if (kw && tem.call(kw, p.n)) esc.v.set(p.n, kw[p.n]);
      else if (f.padroes[k] !== undefined) esc.v.set(p.n, f.padroes[k]);
      else throw lancar('TypeError', no.nome + '() faltou o argumento "' + p.n + '"');
    }
    if (i < args.length) throw lancar('TypeError', no.nome + '() recebeu argumentos demais (' + args.length + ' em vez de ' + ps.length + ')');
    if (kw) for (const n in kw) if (!ps.some(p => p.n === n)) throw lancar('TypeError', no.nome + '() não tem o argumento "' + n + '"');
    return esc;
  }

  instanciar(cls, args, kw) {
    const inst = new InstPy(cls);
    if (ehInstancia(inst, EXC.BaseException)) inst.attrs.set('args', tupla(args.slice()));
    const init = this.acharClasse(cls, '__init__');
    if (init) this.chamar(new Metodo(init, inst), args, kw);
    else if (args.length && !ehInstancia(inst, EXC.BaseException)) throw lancar('TypeError', cls.nome + '() não recebe argumentos (a classe não tem __init__)');
    return inst;
  }

  /* ---------- expressões ---------- */
  *avaliar(no, esc) {
    if (!no.aw) return this.ev(no, esc);
    const aw = new Map();
    yield* this.coletar(no, esc, aw);
    return this.ev(no, esc, aw);
  }

  filhos(no) {
    switch (no.k) {
      case 'bin': case 'logico': return [no.a, no.b];
      case 'un': return [no.a];
      case 'cmp': return [no.a, ...no.vs];
      case 'tern': return [no.c, no.a, no.b];
      case 'attr': return [no.o];
      case 'sub': return [no.o, no.i];
      case 'fatia': return [no.a, no.b, no.c];
      case 'chamar': return [no.f, ...no.args.map(a => a.v), ...no.kw.map(a => a.v)];
      case 'tupla': case 'lista': return no.itens;
      case 'dic': return no.pares.flatMap(p => [p.c, p.v]);
      default: return [];
    }
  }

  *coletar(no, esc, aw) {
    if (!no || !no.aw) return;
    if (no.k === 'await') {
      yield* this.coletar(no.e, esc, aw);
      aw.set(no, yield* this.esperar(this.ev(no.e, esc, aw), no));
      return;
    }
    for (const f of this.filhos(no)) yield* this.coletar(f, esc, aw);
  }

  *esperar(v, no) {
    if (!(v instanceof Corotina)) throw lancar('TypeError', "'await' só funciona com uma chamada async (veio " + tipoDe(v) + ')');
    if (v.usada) throw lancar('RuntimeError', 'esta chamada async já foi esperada antes');
    v.usada = true;
    const r = yield* v.gen;
    estadoLinha.l = no.l;
    return r;
  }

  argumentos(no, esc, aw) {
    const args = []; let kw = null;
    for (const a of no.args) { const v = this.ev(a.v, esc, aw); if (a.estrela) for (const x of paraArray(v)) args.push(x); else args.push(v); }
    if (no.kw.length) { kw = {}; for (const a of no.kw) kw[a.n] = this.ev(a.v, esc, aw); }
    return [args, kw];
  }

  ev(no, esc, aw) {
    switch (no.k) {
      case 'num': case 'str': case 'const': return no.v;
      case 'nome': return this.buscar(no.v, esc);
      case 'bin': return this.operar(no.op, this.ev(no.a, esc, aw), this.ev(no.b, esc, aw));
      case 'un': {
        const a = this.ev(no.a, esc, aw);
        if (no.op === 'not') return !verdade(a);
        if (!ehNum(a)) throw lancar('TypeError', 'não dá para usar "' + no.op + '" em ' + tipoDe(a));
        return no.op === '-' ? -a : no.op === '~' ? -a - 1 : +a;
      }
      case 'logico': { const a = this.ev(no.a, esc, aw); return no.op === 'or' ? (verdade(a) ? a : this.ev(no.b, esc, aw)) : (verdade(a) ? this.ev(no.b, esc, aw) : a); }
      case 'cmp': {
        let a = this.ev(no.a, esc, aw);
        for (let i = 0; i < no.ops.length; i++) {
          const b = this.ev(no.vs[i], esc, aw);
          if (!this.comparar(no.ops[i], a, b)) return false;
          a = b;
        }
        return true;
      }
      case 'tern': return verdade(this.ev(no.c, esc, aw)) ? this.ev(no.a, esc, aw) : this.ev(no.b, esc, aw);
      case 'attr': return this.getattr(this.ev(no.o, esc, aw), no.n);
      case 'sub': {
        const o = this.ev(no.o, esc, aw);
        if (no.i.k === 'fatia') { const f = no.i, n = x => (x === null ? null : this.ev(x, esc, aw)); return this.fatiar(o, { a: n(f.a), b: n(f.b), c: n(f.c) }); }
        return this.getitem(o, this.ev(no.i, esc, aw));
      }
      case 'chamar': {
        if (no.f.k === 'nome' && no.f.v === 'super' && !no.args.length) {
          let e = esc; while (e && !e.classe) e = e.pai;
          if (!e || !(e.self instanceof InstPy)) throw lancar('RuntimeError', 'super() só funciona dentro de um método');
          return new Super(e.self, e.classe);
        }
        const f = this.ev(no.f, esc, aw), [args, kw] = this.argumentos(no, esc, aw);
        estadoLinha.l = no.l;
        return this.chamar(f, args, kw);
      }
      case 'tupla': return tupla(no.itens.map(x => this.ev(x, esc, aw)));
      case 'lista': return no.itens.map(x => this.ev(x, esc, aw));
      case 'dic': { const m = new Map(); for (const p of no.pares) m.set(chaveDic(this.ev(p.c, esc, aw)), this.ev(p.v, esc, aw)); return m; }
      case 'fstr': return no.partes.map(p => {
        if (typeof p === 'string') return p;
        const v = this.ev(p.e, esc, aw), spec = p.spec === null ? null : typeof p.spec === 'string' ? p.spec : this.ev(p.spec, esc, aw);
        return p.conv === 'r' ? formatar(texto(v, true, this.gancho), spec, this.gancho) : formatar(v, spec, this.gancho);
      }).join('');
      case 'comp': return this.compreensao(no, esc);
      case 'lambda': {
        if (!no.def) no.def = { nome: '<lambda>', params: no.params, corpo: [{ k: 'retornar', l: no.l, v: no.corpo }], assinc: false, locais: null, globais: null, externas: null };
        const f = new FuncaoPy(no.def, esc); f.padroes = no.params.map(p => (p.padrao ? this.ev(p.padrao, esc) : undefined)); return f;
      }
      case 'await': if (aw && aw.has(no)) return aw.get(no); throw lancar('RuntimeError', 'await em um lugar que o simulador não consegue esperar');
      default: throw lancar('RuntimeError', 'expressão não suportada pelo simulador: ' + no.k);
    }
  }

  comparar(op, a, b) {
    switch (op) {
      case '==': return igual(a, b);
      case '!=': return !igual(a, b);
      case '<': return ordem(a, b, '<') < 0;
      case '>': return ordem(a, b, '>') > 0;
      case '<=': return ordem(a, b, '<=') <= 0;
      case '>=': return ordem(a, b, '>=') >= 0;
      case 'is': return a === b;
      case 'is not': return a !== b;
      default: {
        let dentro;
        if (typeof b === 'string') { if (typeof a !== 'string') throw lancar('TypeError', '"in" com texto precisa de um texto à esquerda'); dentro = b.includes(a); } else if (b instanceof Map) dentro = b.has(chaveDic(a));
        else dentro = paraArray(b).some(x => igual(x, a));
        return op === 'in' ? dentro : !dentro;
      }
    }
  }

  compreensao(no, esc) {
    const ce = new Escopo(esc), saida = [];
    const rec = i => {
      if (i === no.fors.length) { saida.push(this.ev(no.e, ce)); return; }
      const f = no.fors[i];
      for (const x of paraArray(this.ev(f.iter, i === 0 ? esc : ce))) {
        this.guardar();
        this.atribuir(f.alvo, x, ce);
        if (f.conds.every(c => verdade(this.ev(c, ce)))) rec(i + 1);
      }
    };
    rec(0);
    return saida;
  }
}

Object.assign(Interprete.prototype, metodosComandos);
