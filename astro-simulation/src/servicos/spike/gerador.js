/* ===== Gerador de código Python para o hub SPIKE Prime e listas de ligação e compras. ===== */
import { sensoresUsados } from '../../dominio/programa/verificacao.js';
import { analisar } from '../../dominio/robo/geometria.js';
import { MODELOS } from '../../dominio/robo/pecas.js';
import { mapaPortas } from '../../dominio/robo/portas.js';
import { FORCA_MANOBRA, VEL_MAX } from '../../nucleo/constantes.js';
import { EQUIPE, PROGRAMA } from '../../nucleo/identidade.js';

export function tabelaLigacoes(robo) {
  const M = mapaPortas(robo), t = [];
  for (const q of M.uso) t.push([q.porta ? 'Porta ' + q.porta : 'sem porta livre', q.rotulo]);
  M.matrix.forEach((q, i) => t.push(['   número ' + i + ' do adaptador', q.rotulo]));
  return t;
}

function identificador(prefixo, nome) {
  return prefixo + nome.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]/g, '_');
}

export function gerarSpike(robo, prog) {
  const g = analisar(robo), u = sensoresUsados(prog), M = mapaPortas(robo);
  const tem = ch => M.uso.some(q => q.chave === ch);
  const porta = ch => { const q = M.uso.find(x => x.chave === ch); return q && q.porta ? 'port.' + q.porta : 'None'; };
  const slot = ch => M.matrix.findIndex(q => q.chave === ch);
  const esq = ['MOTOR_E', 'MOTOR_E2'].filter(tem), dir = ['MOTOR_D', 'MOTOR_D2'].filter(tem);
  const linhas = ['ee', 'e', 'm', 'd', 'dd'].filter(k => g.linha[k]);
  const cores = ['ce', 'cd'].filter(k => g.cor[k]);
  const dists = Object.keys(g.ultra);
  const legoLuz = linhas.some(k => g.linha[k].modelo === 'lego'), legoCor = cores.some(k => g.cor[k].modelo === 'lego'), legoDist = dists.some(k => g.ultra[k].modelo === 'lego');
  const garra = tem('GARRA');
  const vars = prog.vars.map(n => identificador('v_', n));
  const L = [];
  L.push('# Gerado pelo ' + PROGRAMA + ' (' + EQUIPE + ') para o SPIKE Prime (app SPIKE 3, Python).',
    '# Confira as portas e CALIBRE os números marcados antes de levar para a pista.', '',
    'from hub import port, motion_sensor, light_matrix, sound', 'import motor');
  if (legoLuz || legoCor) L.push('import color_sensor');
  if (legoDist) L.push('import distance_sensor');
  if (M.matrix.length) L.push('import device');
  L.push('import runloop', '');
  L.push('# ---- Portas do hub ----');
  for (const q of M.uso) if (q.chave !== 'MATRIX') L.push(q.chave + ' = ' + (q.porta ? 'port.' + q.porta : 'None') + '   # ' + q.rotulo);
  if (M.matrix.length) {
    L.push('PORTA_MATRIX = ' + porta('MATRIX') + '   # adaptador dos sensores MATRIX', '',
      '# O adaptador lê os sensores MATRIX (I2C) e manda ' + M.matrix.length + ' número(s) para o hub, nesta ordem:');
    M.matrix.forEach((q, i) => L.push('#   ' + i + ': ' + q.rotulo + (q.chave.startsWith('LINHA') ? ' (0 a 100, 100 = branco)' : q.chave.startsWith('COR') ? ' (cor: 0 preto, 6 verde, 9 vermelho, 10 branco)' : ' (milímetros)')));
  }
  L.push('', '# ---- Calibre estes números ----',
    'SENTIDO_E = 1          # se o motor esquerdo girar ao contrário, troque por -1',
    'SENTIDO_D = -1         # o motor direito costuma ficar espelhado',
    'VEL_MAX = ' + VEL_MAX + '          # graus por segundo com força 100',
    'DIAMETRO_CM = ' + (+g.diam.toFixed(1)) + '     # diâmetro da roda',
    'FORCA_MANOBRA = ' + FORCA_MANOBRA + '       # força usada em andar X cm e virar X graus',
    'ANTECIPA = 3          # graus que o giro para antes, por causa da inércia');
  if (legoLuz) L.push('CAL_PRETO = 8         # reflexão do sensor LEGO sobre a fita preta', 'CAL_BRANCO = 90       # reflexão sobre o branco');
  if (garra) L.push('GARRA_GRAUS = 90       # quanto o motor da garra gira para abrir ou fechar', 'VEL_GARRA = 500');
  L.push('', 'VERDE = 6', 'VERMELHO = 9', 'PRETO = 0', 'BRANCO = 10', '',
    'MOTORES_E = (' + esq.join(', ') + (esq.length === 1 ? ',' : '') + ')', 'MOTORES_D = (' + dir.join(', ') + (dir.length === 1 ? ',' : '') + ')', '',
    'class Fim(Exception):', '    pass', '');
  for (const n of vars) L.push(n + ' = 0');
  if (u.pos) L.push('ultima = 0');
  L.push('',
    'def limitar(v, a, b):', '    return max(a, min(b, v))', '',
    'def motores(e, d):   # força de -100 a 100',
    '    for m in MOTORES_E:', '        motor.run(m, int(SENTIDO_E * limitar(e, -100, 100) * VEL_MAX / 100))',
    '    for m in MOTORES_D:', '        motor.run(m, int(SENTIDO_D * limitar(d, -100, 100) * VEL_MAX / 100))', '',
    'def andou():   # média dos graus que os motores já giraram',
    '    return (abs(motor.relative_position(MOTORES_E[0])) + abs(motor.relative_position(MOTORES_D[0]))) / 2', '',
    'async def andar_cm(sentido, cm):',
    '    if cm < 0:', '        sentido = -sentido', '        cm = -cm',
    '    motor.reset_relative_position(MOTORES_E[0], 0)', '    motor.reset_relative_position(MOTORES_D[0], 0)',
    '    alvo = cm / (3.14159 * DIAMETRO_CM) * 360',
    '    motores(sentido * FORCA_MANOBRA, sentido * FORCA_MANOBRA)',
    '    while andou() < alvo:', '        await runloop.sleep_ms(2)',
    '    motores(0, 0)', '    await runloop.sleep_ms(150)', '',
    'async def virar(lado, graus):   # lado: -1 esquerda, 1 direita (usa o giroscópio do hub)',
    '    if graus < 0:', '        lado = -lado', '        graus = -graus',
    '    while graus > 0:', '        parte = min(graus, 180)   # o giroscópio dá a volta em 180',
    '        motion_sensor.reset_yaw(0)',
    '        motores(lado * FORCA_MANOBRA, -lado * FORCA_MANOBRA)',
    '        while abs(motion_sensor.tilt_angles()[0]) / 10 < parte - ANTECIPA:', '            await runloop.sleep_ms(2)',
    '        motores(0, 0)', '        await runloop.sleep_ms(150)', '        graus -= parte');
  const sensorLinhas = [];
  if (linhas.length) {
    L.push('');
    if (legoLuz) L.push('def normal(v):   # 0 = preto, 100 = branco', '    return limitar((v - CAL_PRETO) * 100 / (CAL_BRANCO - CAL_PRETO), 0, 100)', '');
    if (M.matrix.length) L.push('def matriz(i):', '    d = device.data(PORTA_MATRIX)', '    return d[i] if len(d) > i else 0', '');
    for (const k of linhas) {
      const ch = 'LINHA_' + k.toUpperCase(), lego = g.linha[k].modelo === 'lego';
      L.push('def luz_' + k + '():', lego ? '    return normal(color_sensor.reflection(' + ch + '))' : '    return matriz(' + slot(ch) + ')');
      sensorLinhas.push('(' + Math.round(g.linha[k].pos) + ', luz_' + k + ')');
    }
    L.push('', 'LINHAS = (' + sensorLinhas.join(', ') + (sensorLinhas.length === 1 ? ',' : '') + ')', '',
      'def posicao_linha():   # -100 (linha à esquerda) a 100 (à direita)', '    global ultima', '    soma = 0', '    peso = 0',
      '    for pos, ler in LINHAS:', '        escuro = max(0, 60 - ler())', '        soma += pos * escuro', '        peso += escuro',
      '    if peso > 8:', '        ultima = soma / peso',
      ...(linhas.length >= 3 ? ['    elif abs(ultima) >= 50:', '        ultima = 100 if ultima > 0 else -100   # curva fechada'] : []),
      '    else:', '        ultima = 0   # gap: segue reto', '    return ultima');
  } else if (M.matrix.length) L.push('', 'def matriz(i):', '    d = device.data(PORTA_MATRIX)', '    return d[i] if len(d) > i else 0');
  for (const k of cores) {
    const ch = 'COR_' + k.toUpperCase();
    L.push('', 'def cor_' + k + '():', g.cor[k].modelo === 'lego' ? '    return color_sensor.color(' + ch + ')' : '    return matriz(' + slot(ch) + ')');
  }
  for (const k of dists) {
    const ch = 'DIST_' + k.toUpperCase();
    L.push('', 'def dist_' + k + '():   # em cm; 400 = nada à vista');
    if (g.ultra[k].modelo === 'lego') L.push('    d = distance_sensor.distance(' + ch + ')', '    return 400 if d < 0 else d / 10');
    else L.push('    d = matriz(' + slot(ch) + ')', '    return 400 if d <= 0 or d > 2000 else d / 10');
  }
  L.push('', 'def inclinacao():   # graus; confira o sinal: deve ser positivo com o nariz para cima', '    return motion_sensor.tilt_angles()[1] / 10');
  if (u.div) L.push('', 'def dividir(a, b):', '    return 0 if b == 0 else a / b');

  const val = x => {
    if (x === null || x === undefined) return 'False';
    if (typeof x !== 'object') return String(+x);
    const a = k => val(x.v[k]);
    switch (x.t) {
      case 'veLinha': return g.linha[x.f.s] ? '(luz_' + x.f.s + '() < 50)' : 'False';
      case 'luz': return g.linha[x.f.s] ? 'luz_' + x.f.s + '()' : '100';
      case 'veCor': return g.cor[x.f.s] ? '(cor_' + x.f.s + '() == ' + { verde: 'VERDE', vermelho: 'VERMELHO', preto: 'PRETO', branco: 'BRANCO' }[x.f.cor] + ')' : 'False';
      case 'posLinha': return linhas.length ? 'posicao_linha()' : '0';
      case 'inclinacao': return 'inclinacao()';
      case 'dist': return g.ultra[x.f.lado] ? 'dist_' + x.f.lado + '()' : '400';
      case 'comparar': return x.f.op === '=' ? '(abs(' + a('a') + ' - ' + a('b') + ') < 0.5)' : x.f.op === '!=' ? '(abs(' + a('a') + ' - ' + a('b') + ') >= 0.5)' : '(' + a('a') + ' ' + x.f.op + ' ' + a('b') + ')';
      case 'e': return '(' + a('a') + ' and ' + a('b') + ')';
      case 'ou': return '(' + a('a') + ' or ' + a('b') + ')';
      case 'nao': return '(not ' + a('a') + ')';
      case 'conta': return x.f.op === '/' ? 'dividir(' + a('a') + ', ' + a('b') + ')' : '(' + a('a') + ' ' + x.f.op + ' ' + a('b') + ')';
      case 'var': return identificador('v_', x.f.nome);
      default: return '0';
    }
  };
  const fecha = t => { let n = 0; for (let i = 0; i < t.length; i++) { if (t[i] === '(') n++; if (t[i] === ')') n--; if (n === 0 && i < t.length - 1) return false; } return true; };
  const cond = x => { const t = val(x); return t.startsWith('(') && t.endsWith(')') && fecha(t) ? t.slice(1, -1) : t; };
  let laco = 0;
  const cmds = (lista, rec, saida) => {
    const antes = saida.length;
    for (const s of lista) {
      const P2 = k => val(s.v[k]);
      const add = t => saida.push(rec + t);
      const bloco = (cab, corpo, fim) => { add(cab + ':'); const n = saida.length; cmds(corpo, rec + '    ', saida); if (saida.length === n) add('    pass'); if (fim) add('    ' + fim); };
      switch (s.t) {
        case 'mover': { const m = s.f.dir === 'tras' ? '-' : ''; add('motores(' + m + P2('forca') + ', ' + m + P2('forca') + ')'); break; }
        case 'girar': add(s.f.lado === 'esq' ? 'motores(-' + P2('forca') + ', ' + P2('forca') + ')' : 'motores(' + P2('forca') + ', -' + P2('forca') + ')'); break;
        case 'motores': add('motores(' + P2('e') + ', ' + P2('d') + ')'); break;
        case 'parar': add('motores(0, 0)'); break;
        case 'andarCm': add('await andar_cm(' + (s.f.dir === 'tras' ? -1 : 1) + ', ' + P2('cm') + ')'); break;
        case 'virar': add('await virar(' + (s.f.lado === 'esq' ? -1 : 1) + ', ' + P2('graus') + ')'); break;
        case 'sempre': bloco('while True', s.b, 'await runloop.sleep_ms(5)'); break;
        case 'repetir': bloco('for _i' + (++laco) + ' in range(int(round(' + P2('n') + ')))', s.b, 'await runloop.sleep_ms(5)'); break;
        case 'enquanto': bloco('while ' + cond(s.v.c), s.b, 'await runloop.sleep_ms(5)'); break;
        case 'se': bloco('if ' + cond(s.v.c), s.b); break;
        case 'senao': {
          add('if ' + cond(s.v.c) + ':'); let n = saida.length; cmds(s.b, rec + '    ', saida); if (saida.length === n) add('    pass');
          add('else:'); n = saida.length; cmds(s.a, rec + '    ', saida); if (saida.length === n) add('    pass');
          break;
        }
        case 'esperar': add('await runloop.sleep_ms(int(' + P2('s') + ' * 1000))'); break;
        case 'esperarAte': add('while not ' + cond(s.v.c).replace(/^(.*)$/, '($1)') + ':'); add('    await runloop.sleep_ms(5)'); break;
        case 'terminar': add('raise Fim()'); break;
        case 'guardar': add(identificador('v_', s.f.nome) + ' = ' + P2('val')); break;
        case 'somar': add(identificador('v_', s.f.nome) + ' += ' + P2('val')); break;
        case 'led': add(s.f.on === '1' ? 'light_matrix.set_pixel(2, 2, 100)' : 'light_matrix.clear()'); break;
        case 'apitar': add('await sound.beep(1000, int(' + P2('s') + ' * 1000), 100)'); break;
        case 'garra': if (garra) add('await motor.run_for_degrees(GARRA, ' + (s.f.acao === 'abrir' ? '' : '-') + 'GARRA_GRAUS, VEL_GARRA)'); break;
        case 'escrever': add('print(' + P2('val') + ')'); break;
        case 'chamar': if (prog.funcs.some(q => q.nome === s.f.nome)) add('await ' + identificador('bloco_', s.f.nome) + '()'); break;
      }
    }
    return saida.length - antes;
  };
  const globais = (vars.length || u.pos) ? ['    global ' + [...vars, ...(u.pos ? ['ultima'] : [])].join(', ')] : [];
  const funcao = (nome, corpo) => {
    L.push('', 'async def ' + nome + '():', ...globais);
    const n = L.length; cmds(corpo, '    ', L);
    if (L.length === n && !globais.length) L.push('    pass');
  };
  for (const fn of prog.funcs) funcao(identificador('bloco_', fn.nome), fn.b);
  funcao('programa', prog.main);
  L.push('', 'async def principal():', '    await runloop.sleep_ms(1000)   # tempo para o giroscópio firmar', '    motion_sensor.reset_yaw(0)',
    '    try:', '        await programa()', '    except Fim:', '        pass', '    motores(0, 0)', '', 'runloop.run(principal())', '');
  return L.join('\n');
}

export function listaPecas(robo) {
  const n = {}, M = mapaPortas(robo);
  const conta = nome => { n[nome] = (n[nome] || 0) + 1; };
  for (const p of robo.pecas) {
    if (p.tipo === 'roda') conta('Motor SPIKE + roda');
    else if (p.tipo === 'esteira') conta('Motor SPIKE + esteira');
    else if (p.tipo === 'boba') conta('Roda boba (esfera)');
    else if (p.tipo === 'hub') conta('Hub SPIKE Prime');
    else if (p.tipo === 'tracer') conta('MATRIX Line Tracer 10CH');
    else if (MODELOS[p.tipo]) conta(MODELOS[p.tipo][p.modelo || 'matrix'].nome + ({ linha: ' (linha)', cor: ' (cor)', ultra: '' }[p.tipo]));
    else if (p.tipo === 'garra') conta('Garra com motor SPIKE');
    else if (p.tipo === 'bico') conta('Bico chanfrado (imprimir em 3D)');
    else if (p.tipo === 'alca') conta('Alça');
    else conta('Peça própria');
  }
  if (!n['Hub SPIKE Prime']) n['Hub SPIKE Prime'] = 1;
  if (M.matrix.length) n['Adaptador I²C dos MATRIX para o SPIKE'] = 1;
  return Object.entries(n);
}
