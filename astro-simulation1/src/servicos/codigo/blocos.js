/* ===== Analisador de programas em blocos. ===== */
import { avisosPrograma } from '../../dominio/programa/verificacao.js';
import { descreverBloco } from '../analise/registro.js';
import { item, ordenar } from './comum.js';

export function analisarBlocos(prog, robo) {
  const P = [], vars = new Set(prog.vars || []), lidas = new Set(), escritas = new Set(), chamadas = new Set();
  const fnNomes = new Set((prog.funcs || []).map(f => f.nome));
  const rot = n => descreverBloco(n);
  const add = (nivel, texto, dica, n) => P.push(item(nivel, texto, dica, n ? { bloco: n.id, onde: rot(n) } : {}));
  const ehConst = x => typeof x === 'number';
  const percorrerValor = (x, ctx) => {
    if (!x || typeof x !== 'object') return;
    if (x.t === 'var') lidas.add(x.f.nome);
    if (x.t === 'conta' && x.f.op === '/' && x.v.b === 0) add('erro', 'Divisão por zero.', 'O robô trava no valor "infinito". Use outro divisor.', x);
    if (x.t === 'comparar' && ehConst(x.v.a) && ehConst(x.v.b)) {
      const r = { '<': x.v.a < x.v.b, '>': x.v.a > x.v.b, '=': x.v.a === x.v.b, '!=': x.v.a !== x.v.b }[x.f.op];
      add('aviso', `A comparação "${rot(x)}" dá sempre ${r ? 'verdadeiro' : 'falso'}.`, 'Compare com um sensor ou uma variável para a condição mudar.', x);
    }
    for (const k in x.v || {}) percorrerValor(x.v[k], ctx);
  };
  const lista = (nos, ctx) => {
    let fim = null;
    nos.forEach((n, i) => {
      if (fim) { add('aviso', `"${rot(n)}" nunca roda: vem depois de ${fim}.`, 'Mova o bloco para antes, ou apague.', n); fim = null; }
      no(n, ctx);
      if (n.t === 'sempre') fim = '"repetir para sempre"';
      if (n.t === 'terminar') fim = '"terminar o programa"';
    });
  };
  const temMov = ns => ns.some(n => ['mover', 'girar', 'motores', 'andarCm', 'virar'].includes(n.t) || temMov(n.b || []) || temMov(n.a || []));
  const temEspera = ns => ns.some(n => ['esperar', 'esperarAte', 'andarCm', 'virar'].includes(n.t) || temEspera(n.b || []) || temEspera(n.a || []));
  const usaSensor = ns => ns.some(n => ['veLinha', 'luz', 'veCor', 'posLinha', 'dist', 'inclinacao'].includes(n.t) || Object.values(n.v || {}).some(v => v && typeof v === 'object' && usaSensor([v])) || usaSensor(n.b || []) || usaSensor(n.a || []));
  const no = (n, ctx) => {
    for (const k in n.v) percorrerValor(n.v[k], ctx);
    if (['se', 'senao', 'enquanto', 'esperarAte'].includes(n.t) && (n.v.c === null || n.v.c === undefined)) add('erro', `"${rot(n)}" está sem condição.`, 'Encaixe um bloco de sensor ou comparação no espaço da condição.', n);
    if (n.t === 'guardar' || n.t === 'somar') escritas.add(n.f.nome);
    if (n.t === 'chamar') {
      chamadas.add(n.f.nome);
      if (!fnNomes.has(n.f.nome)) add('erro', `Chama a função "${n.f.nome}", que não existe.`, 'Crie a função ou troque o bloco.', n);
      if (ctx.fn && n.f.nome === ctx.fn) add('aviso', `A função "${ctx.fn}" chama a si mesma.`, 'O simulador limita a profundidade a 12 níveis; prefira um laço.', n);
    }
    if ((n.t === 'mover' || n.t === 'girar') && Math.abs(+n.v.forca) > 100) add('aviso', `Força ${n.v.forca} passa de 100 e será cortada em 100.`, 'Use de -100 a 100.', n);
    if (n.t === 'motores') for (const k of ['e', 'd']) if (ehConst(n.v[k]) && Math.abs(n.v[k]) > 100) add('aviso', `Força ${n.v[k]} passa de 100 e será cortada.`, 'Use de -100 a 100.', n);
    if (n.t === 'andarCm' && n.v.cm === 0) add('aviso', '"andar 0 cm" não faz nada.', '', n);
    if (n.t === 'virar' && n.v.graus === 0) add('aviso', '"virar 0 graus" não faz nada.', '', n);
    if (n.t === 'virar' && Math.abs(n.v.graus) > 360) add('info', `Virar ${n.v.graus}° dá mais de uma volta.`, '', n);
    if (n.t === 'repetir' && ehConst(n.v.n) && n.v.n <= 0) add('aviso', 'Repetir 0 vezes (ou menos): o conteúdo nunca roda.', '', n);
    if (n.t === 'esperar' && ehConst(n.v.s) && n.v.s < 0) add('aviso', 'Esperar um tempo negativo.', '', n);
    if (n.t === 'esperarAte' && n.v.c && typeof n.v.c === 'object') {
      add('info', 'Sem tempo limite em "esperar até": se a condição nunca ficar verdadeira, o robô fica parado aqui para sempre.', 'Combine com uma variável de tempo ou outra condição de saída.', n);
    }
    if ((n.t === 'se' || n.t === 'enquanto' || n.t === 'repetir' || n.t === 'sempre') && !(n.b || []).length) add('info', `"${rot(n)}" está vazio.`, '', n);
    if (n.t === 'sempre') {
      const b = n.b || [];
      if (b.length && !temMov(b) && !temEspera(b) && !usaSensor(b)) add('aviso', 'Laço infinito sem mover, sem esperar e sem ler sensor.', 'O programa fica preso aqui sem fazer nada útil.', n);
      if (b.some(q => q.t === 'esperar' && +q.v.s >= 0.15) && usaSensor(b)) add('aviso', 'Espera longa dentro do laço que lê sensores: o robô demora a reagir à linha.', 'Tire o "esperar" do laço, ou use esperas de poucos centésimos de segundo.', n);
    }
    lista(n.b || [], ctx); lista(n.a || [], ctx);
    // sugestão: duas viradas seguidas para o mesmo lado
  };
  const sequencia = (ns) => {
    for (let i = 1; i < ns.length; i++) if (ns[i].t === 'virar' && ns[i - 1].t === 'virar' && ns[i].f.lado === ns[i - 1].f.lado && ehConst(ns[i].v.graus) && ehConst(ns[i - 1].v.graus)) add('info', `Duas viradas seguidas para o mesmo lado (${ns[i - 1].v.graus}° e ${ns[i].v.graus}°).`, `Dá para virar ${ns[i - 1].v.graus + ns[i].v.graus}° de uma vez.`, ns[i]);
    for (let i = 1; i < ns.length; i++) if (ns[i].t === 'parar' && ns[i - 1].t === 'parar') add('info', 'Dois "parar" seguidos.', 'Um basta.', ns[i]);
    for (const n of ns) { sequencia(n.b || []); sequencia(n.a || []); }
  };
  if (!(prog.main || []).length && !(prog.funcs || []).some(f => f.b.length)) add('erro', 'O programa está vazio.', 'Arraste blocos para a área do programa ou carregue um exemplo.');
  lista(prog.main || [], {}); sequencia(prog.main || []);
  for (const fn of prog.funcs || []) { lista(fn.b, { fn: fn.nome }); sequencia(fn.b); if (!fn.b.length) add('info', `A função "${fn.nome}" está vazia.`, ''); }
  for (const fn of prog.funcs || []) if (!chamadas.has(fn.nome)) add('info', `A função "${fn.nome}" nunca é chamada.`, 'Use o bloco "fazer" ou apague a função.');
  for (const v of vars) {
    if (!escritas.has(v) && lidas.has(v)) add('aviso', `A variável "${v}" é lida mas nunca recebe valor: vale sempre 0.`, 'Use "guardar" para dar um valor inicial.');
    else if (!escritas.has(v) && !lidas.has(v)) add('info', `A variável "${v}" não é usada.`, 'Apague para deixar o programa mais limpo.');
    else if (escritas.has(v) && !lidas.has(v)) add('info', `A variável "${v}" recebe valor mas nunca é lida.`, '');
  }
  if (robo) for (const t of avisosPrograma(robo, prog)) add('aviso', t, 'Adicione o sensor na aba Montar ou tire o bloco que o usa.');
  // sem laço e sem fim: roda uma vez só
  const usaSempre = JSON.stringify(prog).includes('"t":"sempre"');
  if ((prog.main || []).length && !usaSempre && !JSON.stringify(prog).includes('"t":"enquanto"')) add('info', 'O programa não tem laço: ele executa uma vez e termina.', 'Para seguir linha, ponha os blocos dentro de "repetir para sempre".');
  return ordenar(P);
}
