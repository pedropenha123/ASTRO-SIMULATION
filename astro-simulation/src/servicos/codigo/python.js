/* ===== Analisador de programas em Python (MicroPython do SPIKE). ===== */
import { balanco, item, limpar, linhaDe, ordenar } from './comum.js';
import { verificarPython } from '../../simulacao/python/index.js';
import { dispositivosDoHub } from '../eletronica/verificacao.js';

const PY_ASYNC = { runloop: ['sleep_ms', 'until'], motor: ['run_for_degrees', 'run_for_time', 'run_to_absolute_position', 'run_to_relative_position'], sound: ['beep'], light_matrix: ['write'] };

const PY_API = {
  motor: ['run', 'stop', 'velocity', 'relative_position', 'absolute_position', 'reset_relative_position', 'set_duty_cycle', 'get_duty_cycle', 'run_for_degrees', 'run_for_time', 'run_to_absolute_position', 'run_to_relative_position', 'status'],
  runloop: ['run', 'sleep_ms', 'until'],
  color_sensor: ['color', 'reflection', 'rgbi'],
  distance_sensor: ['distance', 'clear'],
  motion_sensor: ['tilt_angles', 'angular_velocity', 'acceleration', 'reset_yaw', 'stable', 'gesture', 'up_face', 'quaternion', 'set_yaw_face', 'tap_count'],
  light_matrix: ['write', 'show', 'show_image', 'set_pixel', 'clear', 'get_pixel', 'set_orientation', 'get_orientation'],
  sound: ['beep', 'stop', 'volume'],
  device: ['data', 'id', 'get_duty_cycle', 'set_duty_cycle', 'ready'],
};

export function analisarPython(cod, robo) {
  const P = [], add = (nivel, texto, dica, linha) => P.push(item(nivel, texto, dica, linha ? { linha } : {}));
  if (!cod.trim()) { add('erro', 'O código está vazio.', 'Escreva o programa ou gere um modelo na aba Código SPIKE.'); return P; }
  const limpo = limpar(cod, true), linhas = limpo.split('\n'), orig = cod.split('\n');
  P.push(...balanco(limpo));
  /* o mesmo analisador sintático que o simulador usa para rodar o código */
  const sx = verificarPython(cod);
  if (sx && !P.some(p => p.nivel === 'erro' && p.linha === sx.linha)) {
    if (sx.naoSuportado) add('aviso', 'O simulador não executa isto: ' + sx.mensagem + '.', 'É Python válido no hub, mas fora do subconjunto que o simulador roda. Teste a lógica com blocos ou JavaScript, ou reescreva este trecho.', sx.linha);
    else add('erro', sx.tipo + ': ' + sx.mensagem + '.', 'Esta é a primeira linha que o simulador não consegue entender; corrija e confira de novo.', sx.linha);
  }
  const tab = orig.findIndex(l => /^\t/.test(l)), esp = orig.findIndex(l => /^ +\S/.test(l));
  if (tab >= 0 && esp >= 0) add('erro', 'Mistura tabulação e espaços na indentação.', 'Use só espaços (4 por nível).', tab + 1);
  const asyncPos = [];                          // pilha de indentações das funções
  const cab = /^\s*(if|elif|else|while|for|def|async\s+def|try|except|finally|with|class)\b[^:]*$/;
  const ports = {}, usados = {}, atribuidas = {};
  let dentroAsync = [];                         // [indent, async?]
  let ant = 0;
  linhas.forEach((l, idx) => {
    const L = idx + 1;
    if (!l.trim()) return;
    const ind = l.match(/^\s*/)[0].replace(/\t/g, '    ').length;
    while (dentroAsync.length && ind <= dentroAsync[dentroAsync.length - 1][0]) dentroAsync.pop();
    const t = l.trim();
    if (cab.test(t) && !/:\s*\S/.test(t) && !t.endsWith(':') && !t.endsWith('\\') && !/[(\[{,]\s*$/.test(t)) add('erro', 'Falta ":" no fim desta linha.', 'Linhas com if, while, for, def, try e else terminam com dois pontos.', L);
    if (ind % 4 !== 0 && !/^\s*\)/.test(l)) add('aviso', 'Indentação que não é múltipla de 4.', 'Use 4 espaços por nível.', L);
    if (ind > ant + 4 && ant >= 0) add('erro', 'Indentação a mais sem um bloco acima.', 'Só indente depois de uma linha terminada em ":".', L);
    ant = ind;
    const d = /^(async\s+)?def\s+(\w+)/.exec(t);
    if (d) dentroAsync.push([ind, !!d[1]]);
    if (/\bawait\b/.test(t) && !dentroAsync.some(q => q[1])) add('erro', '"await" fora de uma função "async def".', 'Troque "def" por "async def" na função que contém este await.', L);
    // chamadas assíncronas sem await
    for (const mod in PY_ASYNC) for (const fn of PY_ASYNC[mod]) {
      const r = new RegExp('(^|[^\\w.])' + mod + '\\.' + fn + '\\s*\\(');
      if (r.test(t) && !new RegExp('await\\s+' + mod + '\\.' + fn).test(t) && !new RegExp('(runloop\\.run|create_task)\\(.*' + mod).test(t)) add('erro', `Faltou "await" antes de ${mod}.${fn}(...).`, 'Essa função é assíncrona: sem await o programa não espera.', L);
    }
    // API desconhecida (só aviso leve: a lista é a do SPIKE 3 conhecida pelo simulador)
    const ra = /\b(motor|runloop|color_sensor|distance_sensor|motion_sensor|light_matrix|sound)\.([a-z_]\w*)\s*\(/g; let m;
    while ((m = ra.exec(t))) if (!PY_API[m[1]].includes(m[2])) add('info', `Não reconheço ${m[1]}.${m[2]}().`, 'Confira o nome na documentação do SPIKE 3; pode ser um erro de digitação.', L);
    const pa = /^([A-Za-z_]\w*)\s*=\s*port\.([A-F])\b/.exec(t); if (pa) ports[pa[1]] = pa[2];
    const at = /^([A-Za-z_]\w*)\s*(?:[-+*\/]?=)(?!=)/.exec(t); if (at && ind === 0 && !/^[A-Z0-9_]+$/.test(at[1])) atribuidas[at[1]] = L;
    if (/\/\s*0(?![\d.])/.test(t)) add('erro', 'Divisão por zero.', '', L);
    if (/^\s*(if|while|elif)\b[^=!<>]*[^=!<>]=[^=]/.test(t) && !/lambda/.test(t)) add('aviso', 'Uma atribuição ("=") dentro da condição.', 'Para comparar use "==".', L);
  });
  // while True sem await
  for (let i = 0; i < linhas.length; i++) {
    if (!/^\s*while\s+(True|1)\s*:/.test(linhas[i])) continue;
    const ind = linhas[i].match(/^\s*/)[0].length; let tem = false, j = i + 1;
    for (; j < linhas.length; j++) { if (linhas[j].trim() && linhas[j].match(/^\s*/)[0].length <= ind) break; if (/\bawait\b/.test(linhas[j])) tem = true; }
    if (!tem) add('aviso', '"while True" sem "await" dentro.', 'No SPIKE 3 isso trava as outras tarefas e pode estourar o tempo. Coloque "await runloop.sleep_ms(10)" no laço.', i + 1);
  }
  if (!/\brunloop\.run\s*\(/.test(limpo)) add('aviso', 'Não achei "runloop.run(main())".', 'Sem ele o programa assíncrono nunca começa no hub.');
  if (!/\b(async\s+)?def\s+main\b/.test(limpo) && /runloop\.run/.test(limpo) === false) add('info', 'Não há função "main".', 'O modelo do SPIKE 3 usa "async def main()".');
  if (!/\bfrom hub import|\bimport hub\b|\bimport motor\b/.test(limpo)) add('info', 'Faltam os imports (from hub import port, import motor...).', 'Gere o modelo na aba Código SPIKE para ver o cabeçalho.');
  // limites de velocidade e portas contra o esquema
  const dev = robo ? dispositivosDoHub(robo) : null;
  const rm = /\bmotor\.run(?:_for_\w+)?\(\s*([A-Za-z_][\w.]*)\s*,([^)]*)\)/g; let m;
  while ((m = rm.exec(limpo))) {
    const alvo = m[1].startsWith('port.') ? m[1].slice(5) : ports[m[1]];
    const L = linhaDe(limpo, m.index);
    const vel = m[2].split(',').map(s => s.trim()).filter(s => /^-?\d+(\.\d+)?$/.test(s));
    if (vel.some(s => Math.abs(+s) > 1110 && !/degrees|time/.test(m[0].slice(0, 20)))) add('aviso', 'Velocidade acima de 1110 °/s: passa do limite do motor.', 'Reduza o valor.', L);
    if (dev && alvo) { const q = dev.lista.find(x => x.porta === alvo); if (!q || q.tipo !== 'motor') add('aviso', `O motor usa a porta ${alvo}, mas no esquema da aba Eletrônica ela ${q ? 'tem ' + q.rotulo : 'está vazia'}.`, 'Confira as portas na aba Eletrônica.', L); }
  }
  const rs = /\b(color_sensor|distance_sensor)\.\w+\(\s*([A-Za-z_][\w.]*)/g;
  while ((m = rs.exec(limpo))) {
    const alvo = m[2].startsWith('port.') ? m[2].slice(5) : ports[m[2]], L = linhaDe(limpo, m.index);
    if (dev && alvo) { const q = dev.lista.find(x => x.porta === alvo); if (!q || q.tipo !== 'sensor') add('aviso', `${m[1]} lê a porta ${alvo}, mas no esquema da aba Eletrônica ela ${q ? 'tem ' + q.rotulo : 'está vazia'}.`, 'Sensores MATRIX não ficam numa porta própria: eles entram pelo adaptador.', L); }
  }
  for (const n in atribuidas) { const usos = (limpo.match(new RegExp('(?<![\\w.])' + n + '(?![\\w])', 'g')) || []).length; if (usos <= 1) add('info', `A variável "${n}" recebe valor mas nunca é usada.`, '', atribuidas[n]); }
  return ordenar(P);
}
