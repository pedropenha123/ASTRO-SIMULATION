/* ===== Sugestões de melhoria do código. ===== */
import { analisar } from '../../dominio/robo/geometria.js';
import { item, limpar } from './comum.js';

export function otimizar(tipo, fonte, robo) {
  const P = [], add = (texto, dica, extra) => P.push(item('info', texto, dica, Object.assign({ otimizacao: true }, extra || {})));
  const temCod = tipo === 'blocos' ? ((fonte.main || []).length || (fonte.funcs || []).some(f => f.b.length)) : String(fonte).trim();
  if (!temCod) return P;
  let usa, nVirar = 0, lido = {};
  const texto = tipo === 'blocos' ? JSON.stringify(fonte) : limpar(String(fonte), tipo === 'py');
  if (tipo === 'blocos') {
    usa = { linha: /"t":"(veLinha|luz|posLinha)"/.test(texto), cor: /"t":"veCor"/.test(texto), ultra: /"t":"dist"/.test(texto), garra: /"t":"garra"/.test(texto), pos: /"t":"posLinha"/.test(texto), veLinha: /"t":"veLinha"/.test(texto) };
    nVirar = (texto.match(/"t":"virar"/g) || []).length;
    const cont = {};
    const percorrer = n => { for (const k in n.v || {}) { const x = n.v[k]; if (typeof x === 'number') cont[x] = (cont[x] || 0) + 1; else if (x && typeof x === 'object') percorrer(x); } (n.b || []).forEach(percorrer); (n.a || []).forEach(percorrer); };
    (fonte.main || []).forEach(percorrer); (fonte.funcs || []).forEach(f => f.b.forEach(percorrer));
    lido = cont;
  } else if (tipo === 'js') {
    usa = { linha: /\brobo\.(posLinha|veLinha|luz)\(/.test(texto), cor: /\brobo\.cor\(/.test(texto), ultra: /\brobo\.dist\(/.test(texto), garra: /\brobo\.garra\(/.test(texto), pos: /\brobo\.posLinha\(/.test(texto), veLinha: /\brobo\.veLinha\(/.test(texto) };
    nVirar = (texto.match(/\brobo\.virar\(/g) || []).length;
    for (const m of texto.matchAll(/(?<![\w.$])(\d+(?:\.\d+)?)(?![\w.])/g)) lido[m[1]] = (lido[m[1]] || 0) + 1;
  } else {
    usa = { linha: false, cor: /color_sensor\.|\bcolor\./.test(texto), ultra: /distance_sensor\./.test(texto), garra: false, pos: false, veLinha: false };
    for (const m of texto.matchAll(/(?<![\w.$])(\d+(?:\.\d+)?)(?![\w.])/g)) lido[m[1]] = (lido[m[1]] || 0) + 1;
    for (const m of texto.matchAll(/sleep_ms\(\s*(\d+)\s*\)/g)) if (+m[1] >= 100 && /while\s+True/.test(texto)) { add(`Espera de ${m[1]} ms no laço principal.`, 'O robô só olha os sensores a cada ' + m[1] + ' ms e reage devagar. Em seguidor de linha use de 5 a 20 ms.'); break; }
  }
  const g = robo ? analisar(robo) : null;
  if (g && tipo !== 'py') {
    if (Object.keys(g.cor).length && !usa.cor) add(`O robô tem ${Object.keys(g.cor).length} sensor(es) de cor que o programa não usa.`, 'Use-os (verde e vermelho da OBR) ou tire-os da montagem para simplificar.');
    if (Object.keys(g.ultra).length && !usa.ultra) add('O robô tem sensor de distância, mas o programa não o lê.', 'Sem ele o robô não detecta obstáculos. Leia a distância no laço principal ou tire o sensor da montagem.');
    if (robo.pecas.some(p => p.tipo === 'garra') && !usa.garra) add('O robô tem garra que o programa nunca aciona.', 'Use "garra abrir/fechar" ou tire a garra da montagem (ela pesa e ocupa porta).');
    if (Object.keys(g.linha).length >= 3 && usa.veLinha && !usa.pos) add('O controle usa só "vê a linha" (liga e desliga), e o robô tem ' + Object.keys(g.linha).length + ' sensores de linha.', 'A posição da linha (posLinha) permite corrigir em proporção ao erro: o robô anda mais suave e mais rápido.');
  }
  if (nVirar >= 3 && tipo !== 'py') add(`O programa usa "virar" ${nVirar} vezes.`, 'Cada virada conta graus das rodas e o erro se acumula (ensaio "Precisão de curvas" em Diagnóstico). Para curvas que precisam de precisão, confira o ângulo com o giroscópio.');
  const naoMagicos = new Set(['0', '1', '2', '3', '10', '45', '90', '100', '180', '360', '0.5', '0.005', '0.01']);
  const rep = Object.entries(lido).filter(([n, q]) => q >= 4 && !naoMagicos.has(String(n))).sort((a, b) => b[1] - a[1]).slice(0, 2);
  for (const [n, q] of rep) add(`O número ${n} aparece ${q} vezes.`, 'Guarde em uma ' + (tipo === 'blocos' ? 'variável' : 'constante') + ' com nome (por exemplo, base ou ganho): para ajustar o robô você muda em um lugar só.');
  return P;
}
