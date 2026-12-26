/* ===== Python: funções embutidas, métodos de texto/lista/dicionário e os módulos math, time e random. ===== */
import { ClassePy, EXC, InstPy, Intervalo, Modulo, ehInstancia, ehNum, formatar, igual, lancar, novaExcecao, numTexto, ordem, texto, tipoDe, tupla, verdade } from './valores.js';

/* lista de itens de qualquer coisa que se possa percorrer */
export function paraArray(v) {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') return Array.from(v);
  if (v instanceof Map) return [...v.keys()];
  if (v instanceof Intervalo) { const r = []; for (let i = 0, x = v.a; i < v.tam; i++, x += v.passo) r.push(x); return r; }
  throw lancar('TypeError', "'" + tipoDe(v) + "' não pode ser percorrido (não é lista, texto, tupla, dicionário nem range)");
}

export const chaveDic = k => {
  if (k === null || ['number', 'string', 'boolean'].includes(typeof k)) return typeof k === 'boolean' ? +k : k;
  throw lancar('TypeError', 'chave de dicionário precisa ser número, texto, True/False ou None (veio ' + tipoDe(k) + ')');
};

const bancario = x => { const f = Math.floor(x), d = x - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1); };
/* round(x, n) como no Python: vale o número exato guardado (2.675 vira 2.67) e o empate exato vai para o par */
const arredondar = (x, n) => {
  if (n === undefined || n === null) return bancario(x);
  if (!Number.isFinite(x)) return x;
  if (n < 0) { const m = Math.pow(10, -n); return bancario(x / m) * m; }
  const abs = Math.abs(x), exato = abs.toFixed(Math.min(100, n + 30)), ponto = exato.indexOf('.');
  let r = Number(abs.toFixed(Math.min(100, n)));
  if (/^50*$/.test(exato.slice(ponto + 1 + n))) { const cima = abs.toFixed(n); if ((+cima[cima.length - 1]) % 2 === 1) r = Number((r - Math.pow(10, -n)).toFixed(n)); }
  return x < 0 ? -r : r;
};
const numero = (v, quem) => { if (!ehNum(v)) throw lancar('TypeError', quem + '() precisa de um número (veio ' + tipoDe(v) + ')'); return +v; };

export function criarPadroes(E) {
  const T = (v, rep) => E.texto(v, rep);
  const B = {};
  const def = (nome, fn, tipoNome) => { fn.pyNome = nome; if (tipoNome) fn.tipoNome = tipoNome; B[nome] = fn; };
  const iteravel = (a, quem) => { if (a.length !== 1) throw lancar('TypeError', quem + '() espera 1 argumento'); return paraArray(a[0]); };

  def('print', (a, kw) => {
    const sep = kw && kw.sep !== undefined ? kw.sep : ' ', fim = kw && kw.end !== undefined ? kw.end : '\n';
    E.sim.registrar(a.map(x => T(x)).join(sep) + (fim === '\n' ? '' : fim));
    return null;
  });
  def('len', a => {
    const v = a[0];
    if (typeof v === 'string' || Array.isArray(v)) return v.length;
    if (v instanceof Map) return v.size;
    if (v instanceof Intervalo) return v.tam;
    throw lancar('TypeError', "'" + tipoDe(v) + "' não tem tamanho (len)");
  });
  def('range', a => {
    const n = a.map(x => numero(x, 'range'));
    if (n.length < 1 || n.length > 3) throw lancar('TypeError', 'range() espera de 1 a 3 argumentos');
    if (n.some(x => !Number.isInteger(x))) throw lancar('TypeError', 'range() só aceita números inteiros');
    const r = n.length === 1 ? new Intervalo(0, n[0], 1) : new Intervalo(n[0], n[1], n[2] === undefined ? 1 : n[2]);
    if (r.passo === 0) throw lancar('ValueError', 'o passo do range() não pode ser 0');
    return r;
  });
  def('abs', a => Math.abs(numero(a[0], 'abs')));
  const extremo = (nome, sinal) => (a, kw) => {
    const itens = a.length === 1 ? paraArray(a[0]) : a;
    if (!itens.length) { if (kw && kw.default !== undefined) return kw.default; throw lancar('ValueError', nome + '() de uma sequência vazia'); }
    const chave = kw && kw.key ? x => E.chamar(kw.key, [x]) : x => x;
    let melhor = itens[0], mk = chave(melhor);
    for (let i = 1; i < itens.length; i++) { const k = chave(itens[i]); if (ordem(k, mk, nome) * sinal > 0) { melhor = itens[i]; mk = k; } }
    return melhor;
  };
  def('min', extremo('min', -1)); def('max', extremo('max', 1));
  def('sum', (a, kw) => { let s = a[1] !== undefined ? a[1] : kw && kw.start !== undefined ? kw.start : 0; for (const x of paraArray(a[0])) s = E.operar('+', s, x); return s; });
  def('round', a => arredondar(numero(a[0], 'round'), a[1]));
  def('int', a => {
    const v = a.length ? a[0] : 0;
    if (typeof v === 'string') {
      const base = a[1] || 10, t = v.trim().replace(/_/g, '');
      const n = base === 10 ? (/^[+-]?\d+$/.test(t) ? parseInt(t, 10) : NaN) : parseInt(t, base);
      if (Number.isNaN(n)) throw lancar('ValueError', 'invalid literal for int(): ' + texto(v, true));
      return n;
    }
    const x = numero(v, 'int');
    if (!Number.isFinite(x)) throw lancar(Number.isNaN(x) ? 'ValueError' : 'OverflowError', 'não dá para converter ' + numTexto(x) + ' em int');
    return Math.trunc(x);
  }, 'int');
  def('float', a => {
    const v = a.length ? a[0] : 0;
    if (typeof v === 'string') {
      const t = v.trim().toLowerCase();
      if (t === 'inf' || t === '+inf' || t === 'infinity') return Infinity;
      if (t === '-inf' || t === '-infinity') return -Infinity;
      if (t === 'nan') return NaN;
      if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/.test(t)) throw lancar('ValueError', 'could not convert string to float: ' + texto(v, true));
      return parseFloat(t);
    }
    return numero(v, 'float');
  }, 'float');
  def('str', a => (a.length ? T(a[0]) : ''), 'str');
  def('repr', a => T(a[0], true));
  def('bool', a => verdade(a[0]), 'bool');
  def('list', a => (a.length ? paraArray(a[0]).slice() : []), 'list');
  def('tuple', a => tupla(a.length ? paraArray(a[0]).slice() : []), 'tuple');
  def('dict', (a, kw) => {
    const m = new Map();
    if (a.length) for (const par of a[0] instanceof Map ? [...a[0]] : paraArray(a[0])) { const p = paraArray(par); if (p.length !== 2) throw lancar('ValueError', 'dict() precisa de pares (chave, valor)'); m.set(chaveDic(p[0]), p[1]); }
    for (const k in kw || {}) m.set(k, kw[k]);
    return m;
  }, 'dict');
  def('sorted', (a, kw) => {
    const r = paraArray(a[0]).slice(), chave = kw && kw.key ? x => E.chamar(kw.key, [x]) : x => x;
    const dec = r.map((x, i) => [chave(x), x, i]);
    dec.sort((p, q) => ordem(p[0], q[0], 'sorted') * (kw && verdade(kw.reverse) ? -1 : 1) || (kw && verdade(kw.reverse) ? q[2] - p[2] : p[2] - q[2]));
    return dec.map(d => d[1]);
  });
  def('reversed', a => paraArray(a[0]).slice().reverse());
  def('enumerate', (a, kw) => paraArray(a[0]).map((x, i) => tupla([i + (a[1] !== undefined ? a[1] : kw && kw.start || 0), x])));
  def('zip', a => { const ls = a.map(paraArray), n = ls.length ? Math.min(...ls.map(l => l.length)) : 0; return Array.from({ length: n }, (_, i) => tupla(ls.map(l => l[i]))); });
  def('map', a => paraArray(a[1]).map(x => E.chamar(a[0], [x])));
  def('filter', a => paraArray(a[1]).filter(x => verdade(a[0] === null ? x : E.chamar(a[0], [x]))));
  def('any', a => iteravel(a, 'any').some(verdade));
  def('all', a => iteravel(a, 'all').every(verdade));
  def('pow', a => E.operar('**', a[0], a[1]));
  def('divmod', a => tupla([E.operar('//', a[0], a[1]), E.operar('%', a[0], a[1])]));
  def('chr', a => String.fromCharCode(numero(a[0], 'chr')));
  def('ord', a => { if (typeof a[0] !== 'string' || a[0].length !== 1) throw lancar('TypeError', 'ord() espera um texto de 1 caractere'); return a[0].charCodeAt(0); });
  def('isinstance', a => {
    const alvos = Array.isArray(a[1]) ? a[1] : [a[1]];
    return alvos.some(c => {
      if (c instanceof ClassePy) return ehInstancia(a[0], c);
      const t = c && c.tipoNome, v = a[0];
      if (t === 'int') return typeof v === 'boolean' || (typeof v === 'number' && Number.isInteger(v));
      if (t === 'float') return typeof v === 'number';
      return t === tipoDe(v);
    });
  });
  const tipos = new Map();
  def('type', a => { const n = tipoDe(a[0]); if (!tipos.has(n)) tipos.set(n, new ClassePy(n, [], new Map())); return tipos.get(n); });
  def('input', () => { throw lancar('NotImplementedError', 'input() não existe no hub nem no simulador'); });
  for (const nome of Object.keys(EXC)) B[nome] = EXC[nome];
  return B;
}

/* ---------- métodos de texto, lista e dicionário: (self, args, kw, E) ---------- */
const indice = (lista, i, quem) => { const n = lista.length; const k = i < 0 ? i + n : i; if (!Number.isInteger(k) || k < 0 || k >= n) throw lancar('IndexError', quem + ': índice fora da lista'); return k; };

const METODOS = {
  str: {
    upper: s => s.toUpperCase(), lower: s => s.toLowerCase(), capitalize: s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(),
    title: s => s.replace(/\b\w/g, c => c.toUpperCase()),
    strip: (s, a) => (a[0] ? s.replace(new RegExp('^[' + a[0].replace(/[\]\\^-]/g, '\\$&') + ']+|[' + a[0].replace(/[\]\\^-]/g, '\\$&') + ']+$', 'g'), '') : s.trim()),
    lstrip: s => s.trimStart(), rstrip: s => s.trimEnd(),
    split: (s, a) => (a[0] === undefined || a[0] === null ? s.split(/\s+/).filter(Boolean) : s.split(a[0])),
    join: (s, a) => paraArray(a[0]).map(x => { if (typeof x !== 'string') throw lancar('TypeError', 'join() só junta textos (veio ' + tipoDe(x) + ')'); return x; }).join(s),
    replace: (s, a) => s.split(a[0]).join(a[1]),
    startswith: (s, a) => s.startsWith(a[0]), endswith: (s, a) => s.endsWith(a[0]),
    find: (s, a) => s.indexOf(a[0]), count: (s, a) => (a[0] === '' ? s.length + 1 : s.split(a[0]).length - 1),
    isdigit: s => /^\d+$/.test(s), isalpha: s => /^[A-Za-zÀ-ÿ]+$/.test(s),
    ljust: (s, a) => s.padEnd(a[0], a[1] || ' '), rjust: (s, a) => s.padStart(a[0], a[1] || ' '), zfill: (s, a) => s.padStart(a[0], '0'),
    center: (s, a) => { const f = Math.max(0, a[0] - s.length), e = Math.floor(f / 2); return (a[1] || ' ').repeat(e) + s + (a[1] || ' ').repeat(f - e); },
    format: (s, a, kw, E) => {
      let auto = 0;
      return s.replace(/\{\{|\}\}|\{([^{}:!]*)(?:!([rs]))?(?::([^{}]*))?\}/g, (m, campo, conv, spec) => {
        if (m === '{{') return '{'; if (m === '}}') return '}';
        let v;
        if (campo === '' || campo === undefined) v = a[auto++]; else if (/^\d+$/.test(campo)) v = a[+campo]; else v = kw ? kw[campo] : undefined;
        if (v === undefined) throw lancar('IndexError', 'format(): faltou o valor de {' + campo + '}');
        return formatar(conv === 'r' ? texto(v, true) : v, spec, E.gancho);
      });
    },
  },
  list: {
    append: (l, a) => { l.push(a[0]); return null; },
    extend: (l, a) => { for (const x of paraArray(a[0]).slice()) l.push(x); return null; },
    insert: (l, a) => { l.splice(Math.max(0, a[0] < 0 ? l.length + a[0] : a[0]), 0, a[1]); return null; },
    pop: (l, a) => { if (!l.length) throw lancar('IndexError', 'pop() de uma lista vazia'); return l.splice(indice(l, a[0] === undefined ? -1 : a[0], 'pop'), 1)[0]; },
    remove: (l, a) => { const i = l.findIndex(x => igual(x, a[0])); if (i < 0) throw lancar('ValueError', 'remove(): o valor não está na lista'); l.splice(i, 1); return null; },
    index: (l, a) => { const i = l.findIndex(x => igual(x, a[0])); if (i < 0) throw lancar('ValueError', 'o valor não está na lista'); return i; },
    count: (l, a) => l.filter(x => igual(x, a[0])).length,
    reverse: l => { l.reverse(); return null; },
    sort: (l, a, kw, E) => {
      const chave = kw && kw.key ? x => E.chamar(kw.key, [x]) : x => x, dec = l.map((x, i) => [chave(x), x, i]), rev = kw && verdade(kw.reverse);
      dec.sort((p, q) => ordem(p[0], q[0], 'sort') * (rev ? -1 : 1) || (rev ? q[2] - p[2] : p[2] - q[2]));
      dec.forEach((d, i) => { l[i] = d[1]; }); return null;
    },
    copy: l => l.slice(), clear: l => { l.length = 0; return null; },
  },
  tuple: { index: (l, a) => METODOS.list.index(l, a), count: (l, a) => METODOS.list.count(l, a) },
  dict: {
    get: (m, a) => { const k = chaveDic(a[0]); return m.has(k) ? m.get(k) : (a[1] === undefined ? null : a[1]); },
    keys: m => [...m.keys()], values: m => [...m.values()], items: m => [...m].map(([k, v]) => tupla([k, v])),
    pop: (m, a) => { const k = chaveDic(a[0]); if (m.has(k)) { const v = m.get(k); m.delete(k); return v; } if (a[1] !== undefined) return a[1]; throw lancar('KeyError', texto(a[0], true)); },
    setdefault: (m, a) => { const k = chaveDic(a[0]); if (!m.has(k)) m.set(k, a[1] === undefined ? null : a[1]); return m.get(k); },
    update: (m, a) => { for (const [k, v] of a[0] instanceof Map ? a[0] : []) m.set(k, v); return null; },
    clear: m => { m.clear(); return null; }, copy: m => new Map(m),
  },
};

export const metodoDe = (v, nome) => {
  const tabela = typeof v === 'string' ? METODOS.str : Array.isArray(v) ? (v.tp ? METODOS.tuple : METODOS.list) : v instanceof Map ? METODOS.dict : null;
  return tabela && Object.prototype.hasOwnProperty.call(tabela, nome) ? tabela[nome] : null;
};

/* ---------- módulos ---------- */
const dominio = (ok, nome) => { if (!ok) throw lancar('ValueError', 'math domain error (' + nome + ')'); };

export function moduloMath() {
  const f1 = (nome, fn, dom) => [nome, a => { const x = numero(a[0], nome); if (dom) dominio(dom(x), nome); return fn(x); }];
  return new Modulo('math', Object.fromEntries([
    ['pi', Math.PI], ['e', Math.E], ['inf', Infinity], ['nan', NaN], ['tau', 2 * Math.PI],
    f1('sqrt', Math.sqrt, x => x >= 0), f1('sin', Math.sin), f1('cos', Math.cos), f1('tan', Math.tan), f1('atan', Math.atan), f1('asin', Math.asin, x => Math.abs(x) <= 1), f1('acos', Math.acos, x => Math.abs(x) <= 1),
    f1('floor', Math.floor), f1('ceil', Math.ceil), f1('trunc', Math.trunc), f1('fabs', Math.abs), f1('exp', Math.exp), f1('log10', Math.log10, x => x > 0), f1('log2', Math.log2, x => x > 0),
    f1('radians', x => x * Math.PI / 180), f1('degrees', x => x * 180 / Math.PI), f1('isnan', Number.isNaN), f1('isinf', x => Math.abs(x) === Infinity),
    ['log', a => { const x = numero(a[0], 'log'); dominio(x > 0, 'log'); return a[1] === undefined ? Math.log(x) : Math.log(x) / Math.log(numero(a[1], 'log')); }],
    ['atan2', a => Math.atan2(numero(a[0], 'atan2'), numero(a[1], 'atan2'))], ['pow', a => Math.pow(numero(a[0], 'pow'), numero(a[1], 'pow'))],
    ['hypot', a => Math.hypot(...a.map(x => numero(x, 'hypot')))], ['fmod', a => numero(a[0], 'fmod') % numero(a[1], 'fmod')],
    ['copysign', a => Math.abs(numero(a[0], 'copysign')) * (numero(a[1], 'copysign') < 0 || Object.is(a[1], -0) ? -1 : 1)],
  ]));
}

export const moduloTime = sim => new Modulo('time', {
  ticks_ms: () => Math.round(sim.t * 1000), ticks_us: () => Math.round(sim.t * 1e6), time: () => sim.t,
  ticks_diff: a => numero(a[0], 'ticks_diff') - numero(a[1], 'ticks_diff'),
});

export const moduloRandom = sim => new Modulo('random', {
  random: () => sim.rand(),
  randint: a => { const lo = numero(a[0], 'randint'), hi = numero(a[1], 'randint'); return lo + Math.floor(sim.rand() * (hi - lo + 1)); },
  uniform: a => numero(a[0], 'uniform') + sim.rand() * (numero(a[1], 'uniform') - numero(a[0], 'uniform')),
  choice: a => { const l = paraArray(a[0]); if (!l.length) throw lancar('IndexError', 'choice() de uma sequência vazia'); return l[Math.floor(sim.rand() * l.length)]; },
});

export { InstPy, novaExcecao };
