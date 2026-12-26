/* ===== Python: execução dos comandos (if, while, for, def, class, try, import...). Cada comando é um gerador. ===== */
import { FIM } from '../auxiliares.js';
import { ErroPython } from './lexico.js';
import { chaveDic, paraArray } from './padroes.js';
import { ClassePy, Corotina, Corrida, EXC, Escopo, FuncaoPy, Intervalo, PyLancar, ehInstancia, estadoLinha, lancar, novaExcecao, texto, tipoDe, verdade } from './valores.js';

const SAIR = { k: 'break' }, CONTINUAR = { k: 'cont' };
const tem = Object.prototype.hasOwnProperty;

export const metodosComandos = {
  *bloco(lista, esc) {
    for (let i = 0; i < lista.length; i++) { const r = yield* this.exec(lista[i], esc); if (r !== undefined) return r; }
    return undefined;
  },

  *rodarModulo(ast) { yield* this.bloco(ast.corpo, this.global); },

  excecaoDe(e) {
    if (e instanceof PyLancar) return e;
    if (e === FIM || (e && e.fim === true)) return null;
    if (e instanceof RangeError) return new PyLancar(novaExcecao('RecursionError', 'chamadas de função demais umas dentro das outras'), estadoLinha.l);
    if (e instanceof ErroPython) return null;
    if (e instanceof Error) return new PyLancar(novaExcecao('RuntimeError', 'erro interno do simulador: ' + e.message), estadoLinha.l);
    return null;
  },

  combina(inst, alvo) {
    if (alvo instanceof ClassePy) return ehInstancia(inst, alvo);
    if (Array.isArray(alvo)) return alvo.some(c => this.combina(inst, c));
    throw lancar('TypeError', 'o "except" precisa de uma classe de erro (veio ' + tipoDe(alvo) + ')');
  },

  *exec(no, esc) {
    estadoLinha.l = no.l;
    this.sim.pyLinha = no.l;
    switch (no.k) {
      case 'expr': {
        const e = no.e;
        let v;
        if (e.k === 'await' && !e.e.aw) v = yield* this.esperar(this.ev(e.e, esc), e);
        else v = no.aw ? yield* this.avaliar(e, esc) : this.ev(e, esc);
        if (v instanceof Corrida) { v.co.usada = true; yield* v.co.gen; } else if (v instanceof Corotina && !v.usada) { v.usada = true; this.sim.registrar('Aviso (linha ' + no.l + '): faltou "await" nesta chamada, então ela não fez nada.'); }
        return undefined;
      }
      case 'atrib': {
        const v = no.aw ? yield* this.avaliar(no.v, esc) : this.ev(no.v, esc);
        for (const a of no.alvos) this.atribuir(a, v, esc);
        return undefined;
      }
      case 'aug': {
        const val = no.aw ? yield* this.avaliar(no.v, esc) : this.ev(no.v, esc), a = no.alvo;
        const junta = cur => (no.op === '+' && Array.isArray(cur) && !cur.tp && Array.isArray(val) ? (val.forEach(x => cur.push(x)), cur) : this.operar(no.op, cur, val));
        if (a.k === 'nome') this.atribuirNome(a.v, junta(this.buscar(a.v, esc)), esc);
        else if (a.k === 'attr') { const o = this.ev(a.o, esc); this.setattr(o, a.n, junta(this.getattr(o, a.n))); } else { const o = this.ev(a.o, esc), i = this.ev(a.i, esc); this.setitem(o, i, junta(this.getitem(o, i))); }
        return undefined;
      }
      case 'se': {
        for (const r of no.ramos) if (verdade(r.c.aw ? yield* this.avaliar(r.c, esc) : this.ev(r.c, esc))) return yield* this.bloco(r.b, esc);
        return no.senao ? yield* this.bloco(no.senao, esc) : undefined;
      }
      case 'enquanto': {
        for (;;) {
          this.guardar();
          if (!verdade(no.c.aw ? yield* this.avaliar(no.c, esc) : this.ev(no.c, esc))) break;
          const r = yield* this.bloco(no.b, esc);
          if (r !== undefined) { if (r === SAIR) return undefined; if (r === CONTINUAR) continue; return r; }
        }
        return no.senao ? yield* this.bloco(no.senao, esc) : undefined;
      }
      case 'para': {
        const it = no.iter.aw ? yield* this.avaliar(no.iter, esc) : this.ev(no.iter, esc);
        const intervalo = it instanceof Intervalo, arr = intervalo ? null : paraArray(it), n = intervalo ? it.tam : 0;
        for (let k = 0; intervalo ? k < n : k < arr.length; k++) {
          this.guardar();
          this.atribuir(no.alvo, intervalo ? it.a + k * it.passo : arr[k], esc);
          const r = yield* this.bloco(no.b, esc);
          if (r !== undefined) { if (r === SAIR) return undefined; if (r === CONTINUAR) continue; return r; }
        }
        return no.senao ? yield* this.bloco(no.senao, esc) : undefined;
      }
      case 'def': {
        let env = esc; while (env.ehClasse) env = env.pai;
        const f = new FuncaoPy(no, env, esc.ehClasse ? esc.classeAlvo : null);
        f.padroes = no.params.map(p => (p.padrao ? this.ev(p.padrao, esc) : undefined));
        this.atribuirNome(no.nome, f, esc);
        return undefined;
      }
      case 'classe': {
        const bases = no.bases.map(b => this.ev(b, esc));
        for (const b of bases) if (!(b instanceof ClassePy)) throw lancar('TypeError', 'a classe-base precisa ser uma classe');
        const cls = new ClassePy(no.nome, bases, new Map()), ce = new Escopo(esc);
        ce.ehClasse = true; ce.classeAlvo = cls;
        yield* this.bloco(no.corpo, ce);
        for (const [k, v] of ce.v) cls.attrs.set(k, v);
        this.atribuirNome(no.nome, cls, esc);
        return undefined;
      }
      case 'retornar': return { k: 'ret', v: no.v === null ? null : no.aw ? yield* this.avaliar(no.v, esc) : this.ev(no.v, esc) };
      case 'break': return SAIR;
      case 'continue': return CONTINUAR;
      case 'pass': case 'global': return undefined;
      case 'tentar': return yield* this.tentar(no, esc);
      case 'lancar': {
        let v = no.v === null ? this.excAtual : this.ev(no.v, esc);
        if (v === null) throw lancar('RuntimeError', 'não há erro para relançar com "raise"');
        if (v instanceof ClassePy) v = this.instanciar(v, []);
        if (!ehInstancia(v, EXC.BaseException)) throw lancar('TypeError', '"raise" só aceita erros (classes que herdam de Exception)');
        throw new PyLancar(v, no.l);
      }
      case 'importar': {
        for (const { m, como } of no.itens) this.atribuirNome(como, this.modulo(m), esc);
        return undefined;
      }
      case 'de': {
        const mod = this.modulo(no.m);
        for (const { n, como } of no.itens) {
          if (!tem.call(mod.attrs, n)) throw lancar('ImportError', "não existe '" + n + "' em '" + no.m + "' neste simulador");
          this.atribuirNome(como, mod.attrs[n], esc);
        }
        return undefined;
      }
      case 'assegurar': if (!verdade(this.ev(no.c, esc))) throw lancar('AssertionError', no.msg ? this.texto(this.ev(no.msg, esc)) : undefined); return undefined;
      case 'apagar': {
        for (const a of no.alvos) {
          if (a.k === 'nome') { if (!esc.v.delete(a.v)) throw lancar('NameError', "o nome '" + a.v + "' não existe"); } else if (a.k === 'sub') {
            const o = this.ev(a.o, esc), i = this.ev(a.i, esc);
            if (o instanceof Map) { if (!o.delete(chaveDic(i))) throw lancar('KeyError', texto(i, true)); } else if (Array.isArray(o) && !o.tp) { const k = this.getitem(o, i) && (+i < 0 ? +i + o.length : +i); o.splice(k, 1); } else throw lancar('TypeError', 'não dá para apagar item de ' + tipoDe(o));
          } else throw lancar('NotImplementedError', 'este tipo de "del" não é suportado');
        }
        return undefined;
      }
      default: throw lancar('RuntimeError', 'comando não suportado pelo simulador: ' + no.k);
    }
  },

  modulo(nome) {
    if (tem.call(this.modulos, nome)) return this.modulos[nome];
    throw lancar('ImportError', "o módulo '" + nome + "' não existe neste simulador. Disponíveis: " + Object.keys(this.modulos).join(', '));
  },

  *tentar(no, esc) {
    let sinal, erro = false;
    try {
      try { sinal = yield* this.bloco(no.corpo, esc); } catch (e) {
        const exc = this.excecaoDe(e);
        if (!exc) throw e;
        erro = true;
        const h = no.tratadores.find(q => !q.tipo || this.combina(exc.inst, this.ev(q.tipo, esc)));
        if (!h) throw exc;
        if (h.nome) this.atribuirNome(h.nome, exc.inst, esc);
        const anterior = this.excAtual; this.excAtual = exc.inst;
        try { sinal = yield* this.bloco(h.b, esc); } finally { this.excAtual = anterior; }
      }
      if (!erro && no.senao && sinal === undefined) sinal = yield* this.bloco(no.senao, esc);
    } finally {
      if (no.finalmente) { const s2 = yield* this.bloco(no.finalmente, esc); if (s2 !== undefined) sinal = s2; }
    }
    return sinal;
  },
};
