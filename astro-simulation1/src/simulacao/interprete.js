/* ===== Interpretador do programa: executa blocos e programas em JavaScript. ===== */
import { FORCA_MANOBRA } from '../nucleo/constantes.js';
import { limitar } from '../nucleo/matematica.js';
import { FIM } from './auxiliares.js';
import { compilarJS, criarApiJS } from './programa-js.js';

export const metodosInterprete = {
  motores(e, d) { this.al = limitar(+e || 0, -100, 100); this.ar = limitar(+d || 0, -100, 100); },

  valor(x) {
    if (x === null || x === undefined) return 0;
    if (typeof x !== 'object') return +x;
    const a = k => this.valor(x.v[k]);
    switch (x.t) {
      case 'veLinha': return this.g.linha[x.f.s] ? this.luz(x.f.s) < 50 : false;
      case 'veCor': return !!this.g.cor[x.f.s] && this.cor(x.f.s) === x.f.cor;
      case 'posLinha': return this.posLinha();
      case 'luz': return this.luz(x.f.s);
      case 'inclinacao': return this.incl;
      case 'dist': return this.dist(x.f.lado);
      case 'comparar': { const p = a('a'), q = a('b'); return x.f.op === '<' ? p < q : x.f.op === '>' ? p > q : x.f.op === '=' ? Math.abs(p - q) < 0.5 : Math.abs(p - q) >= 0.5; }
      case 'e': return !!a('a') && !!a('b');
      case 'ou': return !!a('a') || !!a('b');
      case 'nao': return !a('a');
      case 'conta': { const p = a('a'), q = a('b'); return x.f.op === '+' ? p + q : x.f.op === '-' ? p - q : x.f.op === '*' ? p * q : q ? p / q : 0; }
      case 'var': return this.vars[x.f.nome] || 0;
      default: return 0;
    }
  },

  *esperarTempo(s) { const fim = this.t + Math.max(0, s); while (this.t < fim - 1e-9) yield; },

  *manobra(medida, alvo, taxa) {
    const ini = this[medida], limite = this.t + 30;
    while (this[medida] - ini + taxa() * 0.05 < alvo && this.t < limite) yield;
    this.motores(0, 0);
    yield* this.esperarTempo(0.15);
  },

  *executar(lista, nivel) {
    for (const s of lista) yield* this.comando(s, nivel);
  },

  *comando(s, nivel) {
    this.atual = s.id;
    if (s.t !== 'sempre' && s.t !== 'repetir' && s.t !== 'enquanto' && s.t !== 'se' && s.t !== 'senao') this.folha = s.id;   // última ação executada (para o replay)
    const val = k => this.valor(s.v[k]);
    switch (s.t) {
      case 'mover': { const p = val('forca') * (s.f.dir === 'tras' ? -1 : 1); this.motores(p, p); break; }
      case 'girar': { const p = val('forca') * (s.f.lado === 'esq' ? -1 : 1); this.motores(p, -p); break; }
      case 'motores': this.motores(val('e'), val('d')); break;
      case 'parar': this.motores(0, 0); break;
      case 'andarCm': {
        const cm = val('cm'), p = FORCA_MANOBRA * (s.f.dir === 'tras' ? -1 : 1) * (cm < 0 ? -1 : 1);
        this.motores(p, p);
        yield* this.manobra('odom', Math.abs(cm), () => Math.abs(this.vl + this.vr) / 2);
        break;
      }
      case 'virar': {
        const g = val('graus'), p = FORCA_MANOBRA * (s.f.lado === 'esq' ? -1 : 1) * (g < 0 ? -1 : 1);
        this.motores(p, -p);
        yield* this.manobra('giro', Math.abs(g), () => Math.abs(this.vl - this.vr) / this.g.bitola * 180 / Math.PI);
        break;
      }
      case 'sempre': for (;;) { yield* this.executar(s.b, nivel); this.atual = s.id; yield; }
      case 'repetir': { const n = Math.min(Math.round(val('n')), 10000); for (let i = 0; i < n; i++) { yield* this.executar(s.b, nivel); yield; } break; }
      case 'enquanto': while (val('c')) { yield* this.executar(s.b, nivel); yield; } break;
      case 'se': if (val('c')) yield* this.executar(s.b, nivel); break;
      case 'senao': yield* this.executar(val('c') ? s.b : s.a, nivel); break;
      case 'esperar': yield* this.esperarTempo(val('s')); break;
      case 'esperarAte': while (!val('c')) yield; break;
      case 'terminar': throw FIM;
      case 'guardar': this.vars[s.f.nome] = +val('val'); break;
      case 'somar': this.vars[s.f.nome] = (this.vars[s.f.nome] || 0) + +val('val'); break;
      case 'led': this.led = s.f.on === '1'; break;
      case 'apitar': this.bip = true; yield* this.esperarTempo(val('s')); this.bip = false; break;
      case 'garra': this.garraAberta = s.f.acao === 'abrir'; yield* this.esperarTempo(0.3); this.moverGarra(); break;
      case 'escrever': this.registrar(String(Math.round(val('val') * 100) / 100)); break;
      case 'chamar': {
        const fn = this.prog.funcs.find(q => q.nome === s.f.nome);
        if (fn && nivel < 12) yield* this.executar(fn.b, nivel + 1);
        break;
      }
    }
  },

  /* ---- programa em JavaScript do aluno ---- */
  *executarJS() {
    this.api = this.api || criarApiJS(this);
    const tique = () => { if (++this.guarda > 300000) throw new Error('Laço que não termina: corrija a condição ou coloque "await robo.esperar(0.01)" dentro dele.'); };
    const principal = compilarJS(this.prog.js)(this.api, Math, tique);
    if (typeof principal !== 'function') throw new Error('Escreva "async function principal(robo) { ... }".');
    const r = principal(this.api);
    if (r && typeof r.next === 'function') yield* r;
  },
};
