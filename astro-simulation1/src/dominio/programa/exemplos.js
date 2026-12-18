/* ===== Programas de exemplo em blocos. ===== */
import { analisar } from '../robo/geometria.js';
import { novoId } from '../../nucleo/ids.js';
import { clonar } from '../../nucleo/matematica.js';

export const N = (t, ff, vv, b, a) => { const o = { t, f: ff || {}, v: vv || {} }; if (b) o.b = b; if (a) o.a = a; return o; };

const Se = (c, b) => N('se', {}, { c }, b);

const SeSenao = (c, b, a) => N('senao', {}, { c }, b, a);

const Sempre = b => N('sempre', {}, {}, b);

const Linha = s => N('veLinha', { s });

const Cor = (s, cor) => N('veCor', { s, cor });

const Ou = (a, b) => N('ou', {}, { a, b });

const E = (a, b) => N('e', {}, { a, b });

const Var = nome => N('var', { nome });

const Guardar = (nome, val) => N('guardar', { nome }, { val });

const Conta = (a, op, b) => N('conta', { op }, { a, b });

const Mover = (forca, dir = 'frente') => N('mover', { dir }, { forca });

const Girar = (lado, forca) => N('girar', { lado }, { forca });

const Andar = cm => N('andarCm', { dir: 'frente' }, { cm });

const Virar = (lado, graus) => N('virar', { lado }, { graus });

const Fazer = nome => N('chamar', { nome });

const Comp = (a, op, b) => N('comparar', { op }, { a, b });

const Parar = () => N('parar');

const seguirP = () => [
  Guardar('erro', N('posLinha')),
  N('motores', {}, { e: Conta(Var('base'), '+', Conta(Var('erro'), '*', 0.55)), d: Conta(Var('base'), '-', Conta(Var('erro'), '*', 0.55)) }),
];

/* distância do primeiro "vi o verde" até o eixo das rodas ficar em cima do cruzamento */
export function ateCentro(robo) {
  if (!robo) return 3.6;
  const g = analisar(robo), c = g.cor.ce || g.cor.cd;
  return Math.max(0, +(3.5 + (c ? c.y : 1) - 1).toFixed(1));
}

/* depois de virar, anda até os sensores de cor saírem de cima do marcador verde */
export function sairVerde(robo) {
  if (!robo) return 0;
  const g = analisar(robo), c = g.cor.ce || g.cor.cd;
  return Math.max(0, +(4.5 - (c ? c.y : 1)).toFixed(1));
}

/* depois de achar a linha de volta do desvio, anda até o eixo das rodas ficar em cima dela */
export function ateLinha(robo) {
  if (!robo) return 7;
  const l = analisar(robo).linha.m;
  return Math.max(0, +((l ? l.y : 5.4) + 1).toFixed(1));
}

export const EXEMPLOS = {
  simples: { nome: 'Seguidor simples (2 sensores)', precisa: { linha: ['e', 'd'] }, fazer: () => ({ vars: ['valor'], funcs: [], main: [
    Sempre([SeSenao(Linha('e'), [Girar('esq', 35)], [SeSenao(Linha('d'), [Girar('dir', 35)], [Mover(30)])])])] }) },
  prop: { nome: 'Seguidor proporcional (3+ sensores)', precisa: { linha: ['e', 'm', 'd'] }, fazer: () => ({ vars: ['base', 'erro'], funcs: [], main: [
    Guardar('base', 32), Sempre(seguirP())] }) },
  verde: { nome: 'Achar o verde e apitar (Nível 0)', precisa: { linha: ['e', 'm', 'd'], cor: true }, fazer: () => ({ vars: ['base', 'erro'], funcs: [], main: [
    Guardar('base', 28), Sempre([Se(Ou(Cor('ce', 'verde'), Cor('cd', 'verde')), [Parar(), N('apitar', {}, { s: 1 }), N('terminar')]), ...seguirP()])] }) },
  obr: { nome: 'Percurso OBR: verde, obstáculo e chegada', precisa: { linha: ['ee', 'e', 'm', 'd', 'dd'], cor: true, ultra: true }, fazer: robo => ({
    vars: ['base', 'erro', 'ate_centro', 'sair_verde', 'ate_linha'],
    main: [
      Guardar('base', 28), Guardar('ate_centro', ateCentro(robo)), Guardar('sair_verde', sairVerde(robo)), Guardar('ate_linha', ateLinha(robo)),
      Sempre([
        SeSenao(Comp(N('inclinacao'), '>', 7), [Guardar('base', 40)], [SeSenao(Comp(N('inclinacao'), '<', -7), [Guardar('base', 22)], [Guardar('base', 28)])]),
        Se(Ou(Cor('ce', 'vermelho'), Cor('cd', 'vermelho')), [Parar(), N('apitar', {}, { s: 0.5 }), N('terminar')]),
        Se(Ou(Cor('ce', 'verde'), Cor('cd', 'verde')), [Fazer('verde')]),
        Se(N('comparar', { op: '<' }, { a: N('dist', { lado: 'frente' }), b: 9 }), [Fazer('desviar')]),
        SeSenao(E(Linha('ee'), Linha('dd')), [Andar(7)], [Fazer('seguir')]),
      ])],
    funcs: [
      { nome: 'seguir', b: seguirP() },
      { nome: 'verde', b: [
        Andar(1),
        SeSenao(E(Cor('ce', 'verde'), Cor('cd', 'verde')), [Virar('dir', 180)],
          [SeSenao(Cor('ce', 'verde'), [Andar(Var('ate_centro')), Virar('esq', 90)], [Andar(Var('ate_centro')), Virar('dir', 90)])]),
        Andar(Var('sair_verde'))] },
      { nome: 'desviar', b: [
        Virar('esq', 90), Andar(19), Virar('dir', 90), Andar(38), Virar('dir', 90),
        Mover(30), N('esperarAte', {}, { c: Linha('m') }), Andar(Var('ate_linha')), Virar('esq', 90)] },
    ] }) },
};

export function comIds(prog) {
  const no = n => {
    n.id = novoId();
    for (const k in n.v) if (n.v[k] && typeof n.v[k] === 'object') no(n.v[k]);
    (n.b || []).forEach(no); (n.a || []).forEach(no);
  };
  prog.main.forEach(no);
  prog.funcs.forEach(fn => { fn.id = novoId(); fn.b.forEach(no); });
  return prog;
}

export const exemplo = (k, robo) => comIds(clonar(EXEMPLOS[k].fazer(robo)));
