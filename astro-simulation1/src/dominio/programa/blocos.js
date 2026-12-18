/* ===== Definição dos blocos de programação. ===== */
import { novoId } from '../../nucleo/ids.js';

export const OP_LINHA = [['ee', 'extremo esq.'], ['e', 'esquerdo'], ['m', 'do meio'], ['d', 'direito'], ['dd', 'extremo dir.']];

const OP_DIR = [['frente', 'frente'], ['tras', 'trás']];

const OP_LADO = [['esq', 'esquerda'], ['dir', 'direita']];

export const CATEGORIAS = [['mov', 'Movimento'], ['sen', 'Sensores'], ['ctl', 'Controle'], ['log', 'Lógica e contas'], ['var', 'Variáveis'], ['sin', 'Sinais e garra'], ['fn', 'Meus blocos']];

const f = (nome, o) => ({ f: nome, o });

const v = (nome, d) => ({ v: nome, d });

const vb = nome => ({ v: nome, bool: true });

export const BLOCOS = {
  mover:      { c: 'mov', p: ['andar para', f('dir', OP_DIR), 'com força', v('forca', 35)] },
  girar:      { c: 'mov', p: ['girar para a', f('lado', OP_LADO), 'com força', v('forca', 35)] },
  motores:    { c: 'mov', p: ['motor esquerdo', v('e', 35), 'direito', v('d', 35)] },
  parar:      { c: 'mov', p: ['parar os motores'] },
  andarCm:    { c: 'mov', p: ['andar para', f('dir', OP_DIR), v('cm', 10), 'cm'] },
  virar:      { c: 'mov', p: ['virar à', f('lado', OP_LADO), v('graus', 90), 'graus'] },
  veLinha:    { c: 'sen', k: 'bool', p: ['sensor', f('s', OP_LINHA), 'vê preto'] },
  veCor:      { c: 'sen', k: 'bool', p: ['cor', f('s', [['ce', 'esquerda'], ['cd', 'direita']]), 'é', f('cor', [['verde', 'verde'], ['vermelho', 'vermelho'], ['preto', 'preto'], ['branco', 'branco']])] },
  posLinha:   { c: 'sen', k: 'num', p: ['posição da linha'] },
  luz:        { c: 'sen', k: 'num', p: ['luz no sensor', f('s', OP_LINHA)] },
  inclinacao: { c: 'sen', k: 'num', p: ['inclinação do robô (graus)'] },
  dist:       { c: 'sen', k: 'num', p: ['distância', f('lado', [['frente', 'à frente'], ['esq', 'à esquerda'], ['dir', 'à direita']])] },
  sempre:     { c: 'ctl', p: ['repetir para sempre'], corpo: true },
  se:         { c: 'ctl', p: ['se', vb('c'), 'então'], corpo: true },
  senao:      { c: 'ctl', p: ['se', vb('c'), 'então'], corpo: true, alt: true },
  repetir:    { c: 'ctl', p: ['repetir', v('n', 3), 'vezes'], corpo: true },
  enquanto:   { c: 'ctl', p: ['enquanto', vb('c')], corpo: true },
  esperar:    { c: 'ctl', p: ['esperar', v('s', 1), 'segundos'] },
  esperarAte: { c: 'ctl', p: ['esperar até', vb('c')] },
  terminar:   { c: 'ctl', p: ['terminar o programa'] },
  comparar:   { c: 'log', k: 'bool', p: [v('a', 0), f('op', [['<', '<'], ['>', '>'], ['=', '='], ['!=', '≠']]), v('b', 10)] },
  e:          { c: 'log', k: 'bool', p: [vb('a'), 'e', vb('b')] },
  ou:         { c: 'log', k: 'bool', p: [vb('a'), 'ou', vb('b')] },
  nao:        { c: 'log', k: 'bool', p: ['não', vb('a')] },
  conta:      { c: 'log', k: 'num', p: [v('a', 1), f('op', [['+', '+'], ['-', '−'], ['*', '×'], ['/', '÷']]), v('b', 1)] },
  guardar:    { c: 'var', p: ['guardar', v('val', 0), 'em', { f: 'nome', lista: 'vars' }] },
  somar:      { c: 'var', p: ['somar', v('val', 1), 'em', { f: 'nome', lista: 'vars' }] },
  var:        { c: 'var', k: 'num', p: [{ f: 'nome', lista: 'vars' }] },
  led:        { c: 'sin', p: [f('on', [['1', 'acender'], ['0', 'apagar']]), 'a luz do hub'] },
  apitar:     { c: 'sin', p: ['apitar por', v('s', 0.5), 'segundos'] },
  garra:      { c: 'sin', p: [f('acao', [['abrir', 'abrir'], ['fechar', 'fechar']]), 'a garra'] },
  escrever:   { c: 'sin', p: ['mostrar no monitor', v('val', 0)] },
  chamar:     { c: 'fn', p: ['fazer', { f: 'nome', lista: 'funcs' }] },
};

export function novoBloco(t, prog) {
  const def = BLOCOS[t];
  const n = { id: novoId(), t, f: {}, v: {} };
  for (const p of def.p) {
    if (typeof p === 'string') continue;
    if (p.f) n.f[p.f] = p.lista === 'vars' ? (prog.vars[0] || 'valor') : p.lista === 'funcs' ? (prog.funcs[0] ? prog.funcs[0].nome : '') : p.o[0][0];
    else n.v[p.v] = p.bool ? null : p.d;
  }
  if (def.corpo) n.b = [];
  if (def.alt) n.a = [];
  return n;
}
