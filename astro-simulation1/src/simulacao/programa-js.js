/* ===== Programas em JavaScript: proteção de laços, compilação e API do robô. ===== */
import { FORCA_MANOBRA } from '../nucleo/constantes.js';
import { FIM } from './auxiliares.js';

export const COD_COR = { preto: 0, branco: 1, verde: 2, vermelho: 3 };

/* o texto do código com comentários e textos entre aspas apagados (mesmo tamanho), para achar laços sem se enganar */
export function mascararJS(cod) {
  const o = cod.split(''); let i = 0; const n = cod.length;
  const apaga = (a, b) => { for (let k = a; k < b; k++) if (o[k] !== '\n') o[k] = ' '; };
  while (i < n) {
    const c = cod[i], d = cod[i + 1];
    if (c === '/' && d === '/') { const a = i; while (i < n && cod[i] !== '\n') i++; apaga(a, i); continue; }
    if (c === '/' && d === '*') { const a = i; i += 2; while (i < n && !(cod[i] === '*' && cod[i + 1] === '/')) i++; i += 2; apaga(a, Math.min(i, n)); continue; }
    if (c === '"' || c === "'" || c === '`') { const a = i + 1; i++; while (i < n && cod[i] !== c) { if (cod[i] === '\\') i++; i++; } apaga(a, i); i++; continue; }
    i++;
  }
  return o.join('');
}

/* injeta uma contagem em todo laço (while e for), para um laço sem fim virar erro em vez de travar a tela */
export function protegerLacos(cod) {
  const m = mascararJS(cod), cortes = [];            // [posição, texto a inserir]
  const re = /\b(while|for)\s*\(/g; let r;
  while ((r = re.exec(m))) {
    const abre = r.index + r[0].length - 1; let nivel = 0, fecha = -1; const pv = [];
    for (let i = abre; i < m.length; i++) {
      if (m[i] === '(') nivel++;
      else if (m[i] === ')') { if (--nivel === 0) { fecha = i; break; } }
      else if (m[i] === ';' && nivel === 1) pv.push(i);
    }
    if (fecha < 0) continue;
    if (r[1] === 'while') { cortes.push([abre + 1, '__t(),(']); cortes.push([fecha, ')']); }
    else if (pv.length === 2) {
      if (!m.slice(pv[0] + 1, pv[1]).trim()) cortes.push([pv[1], ' (__t(),true)']);
      else { cortes.push([pv[0] + 1, ' (__t(),(']); cortes.push([pv[1], '))']); }
    }
  }
  cortes.sort((a, b) => b[0] - a[0]);
  let o = cod; for (const [p, t] of cortes) o = o.slice(0, p) + t + o.slice(p);
  return o;
}

/* "async/await" vira gerador: cada await avança a simulação, como um bloco de espera */
const transpilarJS = cod => protegerLacos(cod).replace(/\basync\s+function\b/g, 'function*').replace(/\bawait\b/g, 'yield*');

export function compilarJS(cod) {
  return new Function('robo', 'Math', '__t', '"use strict";\n' + transpilarJS(cod) +
    '\n;return typeof principal === "function" ? principal : (typeof main === "function" ? main : null);');
}

export function criarApiJS(sim) {
  const guarda = () => { if (++sim.guarda > 20000) throw new Error('Laço sem "await robo.esperar(...)": o programa travaria o robô. Coloque uma espera dentro do laço.'); };
  const n = (x, d = 0) => Number.isFinite(+x) ? +x : d;
  const lado = (l, p) => (l === 'esq' ? -1 : 1) * p;
  return {
    motores(e, d) { guarda(); sim.motores(n(e), n(d)); },
    mover(f) { guarda(); sim.motores(n(f), n(f)); },
    girar(l, f) { guarda(); const p = lado(l, n(f, 35)); sim.motores(p, -p); },
    parar() { sim.motores(0, 0); },
    luz(k) { guarda(); return sim.g.linha[k] ? sim.luz(k) : 100; },
    veLinha(k) { guarda(); return sim.g.linha[k] ? sim.luz(k) < 50 : false; },
    cor(k) { guarda(); return sim.g.cor[k] ? sim.cor(k) : 'branco'; },
    posLinha() { guarda(); return sim.posLinha(); },
    dist(l = 'frente') { guarda(); return sim.dist(l); },
    inclinacao() { guarda(); return sim.incl; },
    yaw() { guarda(); return sim.gyro().yaw; },
    encoderE() { guarda(); return sim.enc[0]; },
    encoderD() { guarda(); return sim.enc[1]; },
    tempo() { guarda(); return sim.t; },
    led(on) { sim.led = !!on; },
    mostrar(x) { sim.registrar(String(typeof x === 'number' ? Math.round(x * 100) / 100 : x)); },
    terminar() { throw FIM; },
    *esperar(s) { yield* sim.esperarTempo(n(s)); },
    *esperarAte(fn) { while (!fn()) { guarda(); yield; } },
    *andarCm(cm, dir = 'frente') {
      const p = FORCA_MANOBRA * (dir === 'tras' ? -1 : 1) * (cm < 0 ? -1 : 1);
      sim.motores(p, p);
      yield* sim.manobra('odom', Math.abs(n(cm)), () => Math.abs(sim.vl + sim.vr) / 2);
    },
    *virar(graus, l = 'dir') {
      const p = FORCA_MANOBRA * (l === 'esq' ? -1 : 1) * (graus < 0 ? -1 : 1);
      sim.motores(p, -p);
      yield* sim.manobra('giro', Math.abs(n(graus)), () => Math.abs(sim.vl - sim.vr) / sim.g.bitola * 180 / Math.PI);
    },
    *apitar(s) { sim.bip = true; yield* sim.esperarTempo(n(s, 0.5)); sim.bip = false; },
    *garra(acao) { sim.garraAberta = acao === 'abrir'; yield* sim.esperarTempo(0.3); sim.moverGarra(); },
  };
}
