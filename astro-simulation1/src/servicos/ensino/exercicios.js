/* ===== Exercícios de lógica com testes automáticos. ===== */
import { clonar } from '../../nucleo/matematica.js';
import { mascararJS, protegerLacos } from '../../simulacao/programa-js.js';

export const EXERCICIOS = [
  { id: 'limitar', titulo: 'Limitar a força do motor', funcao: 'limitar', args: 'x, minimo, maximo',
    enunciado: 'Os motores só aceitam força de -100 a 100. Escreva limitar(x, minimo, maximo): devolve x, mas nunca abaixo do mínimo nem acima do máximo.',
    modelo: 'function limitar(x, minimo, maximo) {\n  // devolva x preso entre minimo e maximo\n  return x;\n}\n',
    testes: [[[150, -100, 100], 100], [[-120, -100, 100], -100], [[30, -100, 100], 30], [[0, 5, 10], 5]],
    solucao: 'function limitar(x, minimo, maximo) { return Math.max(minimo, Math.min(maximo, x)); }' },
  { id: 'posicao', titulo: 'Posição da linha com 5 sensores', funcao: 'posicaoLinha', args: 'luzes',
    enunciado: 'Cada sensor lê de 0 (preto) a 100 (branco). Os pesos dos 5 sensores, da esquerda para a direita, são -100, -50, 0, 50 e 100. Escreva posicaoLinha(luzes): a média dos pesos, ponderada pela escuridão (100 - luz). Se todos veem branco, devolva null.',
    modelo: 'function posicaoLinha(luzes) {\n  const pesos = [-100, -50, 0, 50, 100];\n  // some peso * (100 - luz) e divida pela soma das escuridões\n  return 0;\n}\n',
    testes: [[[[100, 100, 0, 100, 100]], 0], [[[0, 100, 100, 100, 100]], -100], [[[100, 100, 100, 100, 0]], 100], [[[100, 50, 0, 100, 100]], -16.6667, 0.01], [[[100, 100, 100, 100, 100]], null]],
    solucao: 'function posicaoLinha(luzes) { const p = [-100,-50,0,50,100]; let s = 0, t = 0; luzes.forEach((l, i) => { s += p[i] * (100 - l); t += 100 - l; }); return t === 0 ? null : s / t; }' },
  { id: 'verde', titulo: 'Decidir o cruzamento com verde', funcao: 'decidirVerde', args: 'esquerdo, direito',
    enunciado: 'Na OBR, verde só à esquerda manda virar à esquerda, só à direita manda virar à direita, dois verdes mandam voltar e nenhum verde manda seguir reto. Escreva decidirVerde(esquerdo, direito) (booleanos) que devolve "esquerda", "direita", "retorno" ou "reto".',
    modelo: 'function decidirVerde(esquerdo, direito) {\n  return "reto";\n}\n',
    testes: [[[true, false], 'esquerda'], [[false, true], 'direita'], [[true, true], 'retorno'], [[false, false], 'reto']],
    solucao: 'function decidirVerde(e, d) { return e && d ? "retorno" : e ? "esquerda" : d ? "direita" : "reto"; }' },
  { id: 'graus', titulo: 'Centímetros para graus da roda', funcao: 'cmParaGraus', args: 'cm, diametro',
    enunciado: 'Para andar uma distância contando graus no encoder, é preciso saber quantos graus a roda gira. Escreva cmParaGraus(cm, diametro): graus = cm / (π × diâmetro) × 360.',
    modelo: 'function cmParaGraus(cm, diametro) {\n  return 0;\n}\n',
    testes: [[[17.5929, 5.6], 360, 0.5], [[8.7965, 5.6], 180, 0.5], [[10, 5.6], 204.6, 0.5], [[0, 5.6], 0]],
    solucao: 'function cmParaGraus(cm, d) { return cm / (Math.PI * d) * 360; }' },
  { id: 'angulo', titulo: 'Menor giro entre dois ângulos', funcao: 'menorGiro', args: 'atual, alvo',
    enunciado: 'O giroscópio dá ângulos que passam de 360. Escreva menorGiro(atual, alvo): quantos graus virar (de -180 a 180) para sair do ângulo atual e chegar ao alvo pelo caminho mais curto. Positivo é para a direita.',
    modelo: 'function menorGiro(atual, alvo) {\n  return 0;\n}\n',
    testes: [[[350, 10], 20], [[10, 350], -20], [[90, 90], 0], [[0, 270], -90], [[720, 90], 90]],
    solucao: 'function menorGiro(a, b) { let d = ((b - a) % 360 + 360) % 360; return d > 180 ? d - 360 : d; }' },
  { id: 'histerese', titulo: 'Histerese no sensor de luz', funcao: 'ler', args: 'luz, anterior, baixo, alto',
    enunciado: 'Um sensor perto do limite fica trocando entre preto e branco. A histerese resolve: abaixo de "baixo" é "preto", acima de "alto" é "branco", e entre os dois mantém o valor anterior. Escreva ler(luz, anterior, baixo, alto).',
    modelo: 'function ler(luz, anterior, baixo, alto) {\n  return anterior;\n}\n',
    testes: [[[20, 'branco', 40, 60], 'preto'], [[80, 'preto', 40, 60], 'branco'], [[50, 'preto', 40, 60], 'preto'], [[50, 'branco', 40, 60], 'branco']],
    solucao: 'function ler(l, a, b, c) { return l < b ? "preto" : l > c ? "branco" : a; }' },
  { id: 'pid', titulo: 'Passo de um controle PID', funcao: 'passoPID', args: 'erro, anterior, integral, kp, ki, kd, dt',
    enunciado: 'Escreva passoPID(erro, anterior, integral, kp, ki, kd, dt). Some erro × dt à integral, calcule a derivada (erro - anterior) / dt e devolva {saida, integral} com saida = kp×erro + ki×integral + kd×derivada.',
    modelo: 'function passoPID(erro, anterior, integral, kp, ki, kd, dt) {\n  return { saida: 0, integral: integral };\n}\n',
    testes: [[[10, 0, 0, 1, 0, 0, 0.01], { saida: 10, integral: 0.1 }], [[10, 10, 5, 0, 2, 0, 0.5], { saida: 20, integral: 10 }], [[4, 2, 0, 0, 0, 1, 0.5], { saida: 4, integral: 2 }]],
    solucao: 'function passoPID(e, a, i, kp, ki, kd, dt) { i += e * dt; return { saida: kp * e + ki * i + kd * (e - a) / dt, integral: i }; }' },
];

function igual(a, b, tol) {
  if (typeof b === 'number' && typeof a === 'number') return Math.abs(a - b) <= (tol === undefined ? 1e-6 : tol);
  if (b === null || a === null || typeof a !== 'object' || typeof b !== 'object') return a === b;
  const ka = Object.keys(b);
  return ka.every(k => igual(a[k], b[k], tol)) && Object.keys(a).length === ka.length;
}

/* compila o código do aluno e roda cada teste, com proteção contra laço sem fim */
export function executarTestes(codigo, ex) {
  let f, n = 0;
  const nome = ex.funcao.replace(/[^\w$]/g, ''), achou = new RegExp('\\bfunction\\s+' + nome + '\\b|\\b(?:const|let|var)\\s+' + nome + '\\b').test(mascararJS(codigo));
  if (!achou) return { erro: 'Não achei a função "' + ex.funcao + '". Mantenha o nome e escreva "function ' + ex.funcao + '(' + ex.args + ')".', resultados: [] };
  const tique = () => { if (++n > 2000000) throw new Error('Laço que não termina'); };
  try { f = new Function('__t', 'Math', '"use strict";\n' + protegerLacos(codigo) + '\n;return typeof ' + ex.funcao + ' === "function" ? ' + ex.funcao + ' : null;')(tique, Math); }
  catch (e) { return { erro: 'Erro de sintaxe: ' + e.message, resultados: [] }; }
  if (!f) return { erro: 'A função "' + ex.funcao + '" não foi definida. Escreva "function ' + ex.funcao + '(' + ex.args + ')".', resultados: [] };
  const resultados = ex.testes.map(([args, esperado, tol]) => {
    n = 0;
    try { const obtido = f(...clonar(args)); return { args, esperado, obtido, ok: igual(obtido, esperado, tol) }; }
    catch (e) { return { args, esperado, obtido: undefined, ok: false, erro: e.message }; }
  });
  return { erro: null, resultados, aprovado: resultados.every(r => r.ok) };
}
