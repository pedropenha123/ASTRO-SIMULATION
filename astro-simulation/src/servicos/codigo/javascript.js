/* ===== Analisador de programas em JavaScript. ===== */
import { analisar } from '../../dominio/robo/geometria.js';
import { ARENA_ENSAIO } from '../analise/ensaios.js';
import { balanco, corpoChaves, item, limpar, linhaDe, ordenar } from './comum.js';
import { compilarJS, criarApiJS } from '../../simulacao/programa-js.js';
import { Sim } from '../../simulacao/sim.js';

const API_ASSINCRONA = ['esperar', 'esperarAte', 'andarCm', 'virar', 'apitar', 'garra'];

export function apiConhecida(robo) {
  try { return Object.keys(criarApiJS(new Sim(robo, ARENA_ENSAIO, { vars: [], funcs: [], main: [] }, {}))); }
  catch (e) { return ['motores', 'mover', 'girar', 'parar', 'luz', 'veLinha', 'cor', 'posLinha', 'dist', 'inclinacao', 'yaw', 'encoderE', 'encoderD', 'tempo', 'led', 'mostrar', 'terminar', ...API_ASSINCRONA]; }
}

export function analisarJS(cod, robo) {
  const P = [], add = (nivel, texto, dica, linha) => P.push(item(nivel, texto, dica, linha ? { linha } : {}));
  if (!cod.trim()) { add('erro', 'O código está vazio.', 'Escreva "async function principal(robo) { ... }" ou carregue um modelo.'); return P; }
  const limpo = limpar(cod, false);
  P.push(...balanco(limpo));
  // sintaxe de verdade: o próprio motor do navegador diz se compila
  try { compilarJS(cod); }
  catch (e) {
    if (!P.some(p => p.nivel === 'erro')) add('erro', 'Erro de sintaxe: ' + String(e.message).replace('Unexpected token', 'símbolo inesperado').replace('Unexpected identifier', 'nome inesperado').replace('Unexpected end of input', 'o código termina antes da hora'), 'Confira vírgulas, parênteses e chaves perto do trecho que você mexeu por último.');
  }
  if (!/\bfunction\s*\*?\s*(principal|main)\b/.test(limpo)) add('erro', 'Não achei a função "principal".', 'O simulador roda "async function principal(robo) { ... }".');
  else if (!/\basync\s+function\s+(principal|main)\b/.test(limpo)) add('aviso', 'A função principal não é "async".', 'Escreva "async function principal(robo)" para poder usar "await robo.esperar(...)".');
  const conhecidas = new Set(apiConhecida(robo));
  const re = /\brobo\s*\.\s*([A-Za-z_]\w*)\s*\(/g; let m;
  while ((m = re.exec(limpo))) {
    const nome = m[1], l = linhaDe(limpo, m.index), antes = limpo.slice(Math.max(0, m.index - 12), m.index);
    if (!conhecidas.has(nome)) add('erro', `"robo.${nome}" não existe.`, 'Funções disponíveis: ' + [...conhecidas].join(', ') + '.', l);
    else if (API_ASSINCRONA.includes(nome) && !/\bawait\s*$/.test(antes)) add('erro', `Faltou "await" antes de robo.${nome}(...).`, 'Sem await a espera não acontece e o programa segue adiante.', l);
  }
  // valores dos sensores que o robô não tem
  const g = robo ? analisar(robo) : null;
  if (g) {
    const rs = /\brobo\.(luz|veLinha)\(\s*(['"])(\w+)\2/g; const rc = /\brobo\.cor\(\s*(['"])(\w+)\1/g, ru = /\brobo\.dist\(\s*(['"])(\w+)\1/g;
    const cod2 = cod;
    while ((m = rs.exec(cod2))) if (!g.linha[m[3]]) add('aviso', `O robô não tem o sensor de linha "${m[3]}".`, 'Os sensores montados são: ' + (Object.keys(g.linha).join(', ') || 'nenhum') + '.', linhaDe(cod2, m.index));
    while ((m = rc.exec(cod2))) if (!g.cor[m[2]]) add('aviso', `O robô não tem o sensor de cor "${m[2]}".`, 'Os sensores de cor montados são: ' + (Object.keys(g.cor).join(', ') || 'nenhum') + '.', linhaDe(cod2, m.index));
    while ((m = ru.exec(cod2))) if (!g.ultra[m[2]]) add('aviso', `O robô não tem o sensor de distância "${m[2]}".`, 'Os montados são: ' + (Object.keys(g.ultra).join(', ') || 'nenhum') + '.', linhaDe(cod2, m.index));
  }
  // laços sem await
  const rl = /\b(while|for)\s*\(/g;
  while ((m = rl.exec(limpo))) {
    let nivel = 0, i = m.index + m[0].length - 1, fimCab = -1;
    for (; i < limpo.length; i++) { if (limpo[i] === '(') nivel++; else if (limpo[i] === ')' && --nivel === 0) { fimCab = i; break; } }
    if (fimCab < 0) continue;
    const cab = limpo.slice(m.index, fimCab + 1);
    const corpo = corpoChaves(limpo, fimCab);
    const textoCorpo = corpo && limpo.slice(fimCab + 1, corpo.ini).trim() === '' ? corpo.texto : limpo.slice(fimCab + 1, limpo.indexOf(';', fimCab + 1) + 1);
    if (!/\bawait\b/.test(textoCorpo) && /(\bwhile\s*\(\s*(true|1)\s*\)|\bfor\s*\(\s*;\s*;\s*\))/.test(cab)) add('erro', 'Laço infinito sem "await".', 'O simulador interrompe depois de 20 mil leituras. Coloque "await robo.esperar(0.01)" dentro do laço.', linhaDe(limpo, m.index));
    else if (m[1] === 'while' && !/\bawait\b/.test(textoCorpo) && /robo\./.test(cab)) add('aviso', 'Laço "while" sobre um sensor, sem "await" dentro.', 'Use "await robo.esperarAte(() => ...)" ou ponha uma espera curta dentro do laço.', linhaDe(limpo, m.index));
    if (m[1] === 'while' && /\bwhile\s*\(\s*(true|1)\s*\)/.test(cab) && /robo\.(luz|veLinha|posLinha)/.test(textoCorpo)) {
      const rw = /await\s+robo\.esperar\(\s*(0?\.[1-9]|[1-9])/g; let w;
      while ((w = rw.exec(textoCorpo))) {
        const antes = textoCorpo.slice(0, w.index);
        if ((antes.match(/\{/g) || []).length === (antes.match(/\}/g) || []).length) { add('aviso', 'Espera longa dentro do laço que lê a linha: o robô reage devagar.', 'Use esperas de 0,01 s ou menos no laço principal. Esperas longas só dentro de um "if", numa manobra.', linhaDe(limpo, m.index)); break; }
      }
    }
  }
  // erros lógicos comuns
  const rc2 = /\b(if|while)\s*\(/g;
  while ((m = rc2.exec(limpo))) {
    let nivel = 0, fimC = -1;
    for (let k = m.index + m[0].length - 1; k < limpo.length; k++) { if (limpo[k] === '(') nivel++; else if (limpo[k] === ')' && --nivel === 0) { fimC = k; break; } }
    if (fimC > 0 && /(^|[^=!<>])=(?![=>])/.test(limpo.slice(m.index + m[0].length, fimC))) add('aviso', 'Uma atribuição ("=") dentro da condição.', 'Para comparar use "===" ou "<" e ">".', linhaDe(limpo, m.index));
  }
  const rd = /\/\s*0(?![\d.])/g; while ((m = rd.exec(limpo))) add('erro', 'Divisão por zero.', '', linhaDe(limpo, m.index));
  const rp = /\brobo\.(mover|motores)\(([^)]*)\)/g;
  while ((m = rp.exec(limpo))) for (const a of m[2].split(',')) if (/^\s*-?\d+(\.\d+)?\s*$/.test(a) && Math.abs(+a) > 100) add('aviso', `Força ${a.trim()} passa de 100 e será cortada.`, 'Use de -100 a 100.', linhaDe(limpo, m.index));
  // variáveis que ninguém usa
  const rv = /\b(?:let|const|var)\s+([A-Za-z_$][\w$]*)/g;
  while ((m = rv.exec(limpo))) { const n = m[1], usos = (limpo.match(new RegExp('(?<![\\w$.])' + n.replace(/\$/g, '\\$') + '(?![\\w$])', 'g')) || []).length; if (usos <= 1) add('info', `A variável "${n}" é criada mas nunca usada.`, '', linhaDe(limpo, m.index)); }
  if (!/\brobo\.terminar\(|\bwhile\s*\(|\bfor\s*\(/.test(limpo) && /\brobo\.(posLinha|veLinha|luz)\(/.test(limpo)) add('info', 'O programa lê a linha mas não tem laço: ele executa uma vez e termina.', 'Para seguir linha, use "while (true) { ... await robo.esperar(0.01); }".');
  return ordenar(P);
}
