/* ===== Python: valores do programa, exceções, texto, comparação e operadores. ===== */

/* ---- tipos de valor ----
   int/float -> número do JS; str -> texto; bool -> booleano; None -> null; list -> Array; tuple -> Array com tp = true; dict -> Map */
export class ClassePy { constructor(nome, bases, attrs) { this.nome = nome; this.bases = bases; this.attrs = attrs; } mro() { const r = [this]; for (const b of this.bases) for (const c of b.mro()) if (!r.includes(c)) r.push(c); return r; } }
export class InstPy { constructor(cls) { this.cls = cls; this.attrs = new Map(); } }
export class FuncaoPy { constructor(no, env, classe) { this.no = no; this.env = env; this.classe = classe || null; } }
export class Metodo { constructor(f, self) { this.f = f; this.self = self; } }
export class Corotina { constructor(gen) { this.gen = gen; this.usada = false; } }
export class Corrida { constructor(co) { this.co = co; } }
export class Intervalo { constructor(a, b, passo) { this.a = a; this.b = b; this.passo = passo; } get tam() { return Math.max(0, Math.ceil((this.b - this.a) / this.passo)); } }
export class Modulo { constructor(nome, attrs) { this.nome = nome; this.attrs = attrs; } }
export class Escopo { constructor(pai, locais, globais) { this.v = new Map(); this.pai = pai; this.locais = locais || null; this.globais = globais || null; this.classe = null; this.modulo = pai ? pai.modulo : this; } }

/* exceção lançada: carrega a instância da exceção do Python */
export class PyLancar extends Error { constructor(inst, linha) { super('exceção do Python'); this.inst = inst; this.linha = linha || 0; } }

export const estadoLinha = { l: 0 };

export const tupla = a => { a.tp = true; return a; };
export const ehNum = v => typeof v === 'number' || typeof v === 'boolean';

/* ---- exceções embutidas ---- */
export const EXC = {};
(function () {
  const def = (nome, base) => { EXC[nome] = new ClassePy(nome, base ? [EXC[base]] : [], new Map()); };
  def('BaseException'); def('Exception', 'BaseException'); def('SystemExit', 'BaseException'); def('KeyboardInterrupt', 'BaseException');
  for (const [n, b] of [['ArithmeticError', 'Exception'], ['ZeroDivisionError', 'ArithmeticError'], ['OverflowError', 'ArithmeticError'], ['ValueError', 'Exception'], ['TypeError', 'Exception'],
    ['NameError', 'Exception'], ['UnboundLocalError', 'NameError'], ['LookupError', 'Exception'], ['IndexError', 'LookupError'], ['KeyError', 'LookupError'], ['AttributeError', 'Exception'],
    ['RuntimeError', 'Exception'], ['NotImplementedError', 'RuntimeError'], ['RecursionError', 'RuntimeError'], ['OSError', 'Exception'], ['ImportError', 'Exception'],
    ['StopIteration', 'Exception'], ['AssertionError', 'Exception'], ['MemoryError', 'Exception']]) def(n, b);
})();

export function novaExcecao(tipo, msg) {
  const i = new InstPy(EXC[tipo] || EXC.RuntimeError);
  i.attrs.set('args', msg === undefined ? tupla([]) : tupla([msg]));
  return i;
}
export const lancar = (tipo, msg) => new PyLancar(novaExcecao(tipo, msg), estadoLinha.l);
export const ehInstancia = (obj, cls) => obj instanceof InstPy && obj.cls.mro().includes(cls);

export function tipoDe(v) {
  if (v === null || v === undefined) return 'NoneType';
  switch (typeof v) {
    case 'boolean': return 'bool';
    case 'number': return Number.isInteger(v) ? 'int' : 'float';
    case 'string': return 'str';
    default:
  }
  if (Array.isArray(v)) return v.tp ? 'tuple' : 'list';
  if (v instanceof Map) return 'dict';
  if (v instanceof InstPy) return v.cls.nome;
  if (v instanceof ClassePy) return 'type';
  if (v instanceof FuncaoPy || v instanceof Metodo || typeof v === 'function') return 'function';
  if (v instanceof Modulo) return 'module';
  if (v instanceof Intervalo) return 'range';
  if (v instanceof Corotina) return 'coroutine';
  return 'object';
}

/* ---- texto ---- */
export function numTexto(n) {
  if (Number.isNaN(n)) return 'nan';
  if (n === Infinity) return 'inf';
  if (n === -Infinity) return '-inf';
  return String(n);
}

const aspas = s => {
  const q = s.includes("'") && !s.includes('"') ? '"' : "'";
  return q + s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(/\r/g, '\\r').replace(q === "'" ? /'/g : /"/g, '\\' + q) + q;
};

/* str() e repr(); "gancho" deixa o interpretador chamar __str__ e __repr__ de classes do programa */
export function texto(v, rep, gancho) {
  if (v === null || v === undefined) return 'None';
  switch (typeof v) {
    case 'boolean': return v ? 'True' : 'False';
    case 'number': return numTexto(v);
    case 'string': return rep ? aspas(v) : v;
    default:
  }
  if (Array.isArray(v)) {
    const itens = v.map(x => texto(x, true, gancho));
    return v.tp ? '(' + itens.join(', ') + (itens.length === 1 ? ',' : '') + ')' : '[' + itens.join(', ') + ']';
  }
  if (v instanceof Map) return '{' + [...v].map(([k, x]) => texto(k, true, gancho) + ': ' + texto(x, true, gancho)).join(', ') + '}';
  if (v instanceof InstPy) {
    const g = gancho && gancho(v, rep);
    if (g !== undefined) return g;
    if (ehInstancia(v, EXC.BaseException)) { const a = v.attrs.get('args') || []; return rep ? v.cls.nome + '(' + a.map(x => texto(x, true, gancho)).join(', ') + ')' : (a.length === 1 ? texto(a[0], false, gancho) : a.length ? texto(a, true, gancho) : ''); }
    return '<' + v.cls.nome + ' object>';
  }
  if (v instanceof ClassePy) return "<class '" + v.nome + "'>";
  if (v instanceof FuncaoPy) return '<function ' + v.no.nome + '>';
  if (v instanceof Modulo) return "<module '" + v.nome + "'>";
  if (v instanceof Intervalo) return 'range(' + v.a + ', ' + v.b + (v.passo !== 1 ? ', ' + v.passo : '') + ')';
  if (typeof v === 'function' || v instanceof Metodo) return '<built-in function>';
  return String(v);
}

/* ---- verdade, igualdade e ordem ---- */
export function verdade(v) {
  if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
  if (Array.isArray(v)) return v.length > 0;
  if (v instanceof Map) return v.size > 0;
  if (v instanceof Intervalo) return v.tam > 0;
  return true;
}

export function igual(a, b) {
  if (a === b) return true;
  if (ehNum(a) && ehNum(b)) return +a === +b;
  if (Array.isArray(a) && Array.isArray(b)) return !!a.tp === !!b.tp && a.length === b.length && a.every((x, i) => igual(x, b[i]));
  if (a instanceof Map && b instanceof Map) return a.size === b.size && [...a].every(([k, x]) => b.has(k) && igual(x, b.get(k)));
  return false;
}

/* -1, 0 ou 1; erro de TypeError se os tipos não se comparam */
export function ordem(a, b, op) {
  if (ehNum(a) && ehNum(b)) { a = +a; b = +b; return a < b ? -1 : a > b ? 1 : 0; }
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  if (Array.isArray(a) && Array.isArray(b) && !!a.tp === !!b.tp) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) { if (!igual(a[i], b[i])) return ordem(a[i], b[i], op); }
    return a.length < b.length ? -1 : a.length > b.length ? 1 : 0;
  }
  throw lancar('TypeError', '"' + op + '" não funciona entre ' + tipoDe(a) + ' e ' + tipoDe(b));
}

/* ---- operadores ---- */
const inteiro = (v, op) => { if (!ehNum(v) || !Number.isInteger(+v)) throw lancar('TypeError', 'o operador "' + op + '" só vale para números inteiros'); return +v; };

export function operar(op, a, b, formatoPct) {
  if (ehNum(a) && ehNum(b)) {
    const x = +a, y = +b;
    switch (op) {
      case '+': return x + y;
      case '-': return x - y;
      case '*': return x * y;
      case '/': if (y === 0) throw lancar('ZeroDivisionError', 'divisão por zero'); return x / y;
      case '//': if (y === 0) throw lancar('ZeroDivisionError', 'divisão inteira por zero'); return Math.floor(x / y);
      case '%': { if (y === 0) throw lancar('ZeroDivisionError', 'módulo por zero'); const r = x % y; return r !== 0 && (r < 0) !== (y < 0) ? r + y : r; }
      case '**': if (x === 0 && y < 0) throw lancar('ZeroDivisionError', '0 elevado a um expoente negativo'); return Math.pow(x, y);
      case '&': return inteiro(a, op) & inteiro(b, op);
      case '|': return inteiro(a, op) | inteiro(b, op);
      case '^': return inteiro(a, op) ^ inteiro(b, op);
      case '<<': return inteiro(a, op) * Math.pow(2, inteiro(b, op));
      case '>>': return Math.floor(inteiro(a, op) / Math.pow(2, inteiro(b, op)));
      default:
    }
  }
  if (op === '+') {
    if (typeof a === 'string' && typeof b === 'string') return a + b;
    if (Array.isArray(a) && Array.isArray(b) && !!a.tp === !!b.tp) { const r = a.concat(b); if (a.tp) r.tp = true; return r; }
  }
  if (op === '*') {
    const rep = (s, n) => { n = Math.max(0, Math.floor(+n)); if (typeof s === 'string') return s.repeat(n); let r = []; for (let i = 0; i < n; i++) r = r.concat(s); if (s.tp) r.tp = true; return r; };
    if ((typeof a === 'string' || Array.isArray(a)) && ehNum(b)) return rep(a, b);
    if (ehNum(a) && (typeof b === 'string' || Array.isArray(b))) return rep(b, a);
  }
  if (op === '%' && typeof a === 'string') return formatoPct(a, b);
  throw lancar('TypeError', 'não dá para usar "' + op + '" entre ' + tipoDe(a) + ' e ' + tipoDe(b));
}

/* ---- formatação: format(), f-strings e "%" ---- */
export function formatar(v, spec, gancho) {
  if (!spec) return texto(v, false, gancho);
  const m = /^(?:(.)?([<>^=]))?([+\- ])?(#)?(0)?(\d+)?([,_])?(?:\.(\d+))?([bcdeEfFgGnosxX%])?$/.exec(spec);
  if (!m) throw lancar('ValueError', 'formato inválido: "' + spec + '"');
  let [, preench, alinha, sinal, , zero, larg, milhar, prec, tipo] = m;
  let s;
  const num = ehNum(v) ? +v : null;
  if (tipo && 'bcdeEfFgGnoxX%'.includes(tipo)) {
    if (num === null) throw lancar('ValueError', 'o formato "' + tipo + '" só vale para números');
    if (tipo === 'd' || tipo === 'n') { if (!Number.isInteger(num)) throw lancar('ValueError', 'o formato "d" só vale para inteiros'); s = Math.abs(num).toString(); } else if (tipo === 'f' || tipo === 'F') s = Math.abs(num).toFixed(prec === undefined ? 6 : +prec);
    else if (tipo === '%') s = (Math.abs(num) * 100).toFixed(prec === undefined ? 6 : +prec) + '%';
    else if (tipo === 'e' || tipo === 'E') { s = Math.abs(num).toExponential(prec === undefined ? 6 : +prec).replace(/e([+-])(\d)$/, 'e$10$2'); if (tipo === 'E') s = s.toUpperCase(); } else if (tipo === 'g' || tipo === 'G') s = String(+Math.abs(num).toPrecision(prec === undefined ? 6 : Math.max(1, +prec)));
    else s = Math.abs(inteiro(num, tipo)).toString({ b: 2, o: 8, x: 16, X: 16 }[tipo] || 10);
    if (tipo === 'X') s = s.toUpperCase();
    if (milhar) s = s.replace(/^(\d+)/, d => d.replace(/\B(?=(\d{3})+(?!\d))/g, milhar));
    s = (num < 0 ? '-' : sinal === '+' ? '+' : sinal === ' ' ? ' ' : '') + s;
  } else {
    s = texto(v, false, gancho);
    if (prec !== undefined && typeof v === 'string') s = s.slice(0, +prec);
    else if (prec !== undefined && num !== null) s = num.toFixed(+prec);
  }
  if (larg && s.length < +larg) {
    const falta = +larg - s.length, nu = num !== null && tipo !== 's';
    const al = alinha || (zero ? '=' : nu ? '>' : '<'), ch = preench || (zero ? '0' : ' ');
    if (al === '<') s += ch.repeat(falta);
    else if (al === '>') s = ch.repeat(falta) + s;
    else if (al === '^') s = ch.repeat(Math.floor(falta / 2)) + s + ch.repeat(Math.ceil(falta / 2));
    else { const sg = /^[+\- ]/.test(s) ? s[0] : ''; s = sg + ch.repeat(falta) + s.slice(sg.length); }
  }
  return s;
}

/* "texto %d %s" % valores */
export function formatoPorcento(fmt, args, gancho) {
  const lista = Array.isArray(args) && args.tp ? args : [args];
  let k = 0;
  const r = fmt.replace(/%([-+ 0#]*)(\d+)?(?:\.(\d+))?([sdifrxXeEgG%])/g, (todo, flags, larg, prec, t) => {
    if (t === '%') return '%';
    if (k >= lista.length) throw lancar('TypeError', 'faltam valores para o formato "%"');
    const v = lista[k++];
    const spec = (flags.includes('-') ? '<' : '') + (flags.includes('+') ? '+' : '') + (flags.includes('0') && !flags.includes('-') ? '0' : '') + (larg || '') + (prec !== undefined ? '.' + prec : '') + ({ i: 'd', r: 's' }[t] || t);
    return formatar(t === 'r' ? texto(v, true, gancho) : (t === 's' ? texto(v, false, gancho) : v), spec, gancho);
  });
  if (k < lista.length) throw lancar('TypeError', 'valores demais para o formato "%"');
  return r;
}

