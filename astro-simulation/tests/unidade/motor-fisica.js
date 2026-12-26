// motor novo: física realista, gravação, JavaScript, cenário com vítimas
const t = require('./contexto.mjs');

const C = t.core, R = () => C.CHASSIS.resgate.fazer();
let falhas = 0; const ok = (n, c, extra = '') => { if (!c) falhas++; console.log((c ? 'ok   ' : 'FALHOU ') + n + (extra ? '  ' + extra : '')); };

// 1) física realista chega ao fim da pista OBR
let s = t.rodar(R(), C.PISTAS.obr, C.exemplo('obr', R()), { fisica: { modo: 'realista' }, gravar: true });
ok('realista completa a pista OBR', s.fim === 'chegada', `pts=${s.pontos}/${s.pontosMax} t=${s.t.toFixed(1)} falha=${s.falha}`);
ok('gravação tem amostras a 10 Hz', s.amostras.length > s.t * 9 && s.amostras[0].length === s.canais.length, s.amostras.length + ' amostras, ' + s.canais.length + ' canais');
ok('eventos registrados', s.eventos.some(e => e.tipo === 'ladrilho') && s.eventos.some(e => e.tipo === 'chegada'));

// 2) massa maior acelera mais devagar
const acel = massa => { const r = R();
  const prog = { vars: [], funcs: [], main: [{ id: 'a', t: 'mover', f: { dir: 'frente' }, v: { forca: 100 } }, { id: 'b', t: 'esperar', f: {}, v: { s: 2 } }] };
  const sim = new t.Sim(r, { nome: 'x', cols: 6, rows: 3, celulas: {} }, prog, { fisica: { modo: 'realista', massa } });
  let t90 = null; while (sim.t < 2) { sim.step(0.005); if (t90 === null && sim.vl > 0.9 * sim.g.vmax) t90 = sim.t; } return { t90, v: sim.vl, vmax: sim.g.vmax }; };
const leve = acel(0.5), pesado = acel(2.5);
ok('robô pesado demora mais para atingir 90% da velocidade', leve.t90 !== null && (pesado.t90 === null || pesado.t90 > leve.t90), `leve ${leve.t90} s, pesado ${pesado.t90} s`);

// 3) rampa: realista desacelera na subida
const rampaV = modo => { const r = R(); const prog = C.exemplo('prop', r);
  const sim = new t.Sim(r, C.PISTAS.rampas, { vars: [], funcs: [], main: [{ id: 'm', t: 'mover', f: { dir: 'frente' }, v: { forca: 60 } }, { id: 'e', t: 'esperar', f: {}, v: { s: 9 } }] }, { fisica: { modo } });
  let vmin = 1e9; while (sim.t < 4) { sim.step(0.005); if (sim.incl > 15) vmin = Math.min(vmin, (sim.vl + sim.vr) / 2); } return vmin; };
console.log('     v na rampa  basica', rampaV('basica').toFixed(1), ' realista', rampaV('realista').toFixed(1));

// 4) JavaScript do aluno segue a linha
const codigo = `async function principal(robo) {
  while (true) {
    const e = robo.posLinha();
    robo.motores(30 + e * 0.5, 30 - e * 0.5);
    await robo.esperar(0.005);
  }
}`;
s = t.rodar(R(), C.PISTAS.volta, { vars: [], funcs: [], main: [], js: codigo }, {}, 40);
ok('JavaScript segue a linha por 40 s sem falhar', !s.falha && !s.erroPrograma && s.t >= 39, `t=${s.t.toFixed(1)} falha=${s.falha} erro=${s.erroPrograma}`);
s = t.rodar(R(), C.PISTAS.volta, { vars: [], funcs: [], main: [], js: 'async function principal(robo) { while (true) { robo.mover(30); } }' }, {}, 5);
ok('laço sem await vira erro explicativo, não trava', /await robo\.esperar/.test(s.erroPrograma || ''), s.erroPrograma);
s = t.rodar(R(), C.PISTAS.volta, { vars: [], funcs: [], main: [], js: 'async function principal(robo) { robo.nao_existe(); }' }, {}, 5);
ok('erro de execução é capturado', /nao_existe/.test(s.erroPrograma || ''), s.erroPrograma);

// 5) cenário de resgate: pegar vítima e levar até a área
const cen = { nome: 'sala', cols: 4, rows: 3, celulas: {}, cenario: { partida: { x: 20, y: 60, graus: 90 }, paredes: true, obstaculos: [], zona: { x: 80, y: 40, w: 30, h: 40 }, vitimas: [{ x: 50, y: 60, tipo: 'viva' }] } };
const prog = `async function principal(robo) {
  await robo.garra('abrir');
  await robo.andarCm(22);
  await robo.garra('fechar');
  await robo.andarCm(45);
  await robo.garra('abrir');
  await robo.andarCm(5, 'tras');
}`;
s = t.rodar(R(), cen, { vars: [], funcs: [], main: [], js: prog }, { regras: { vitimaViva: 30 } }, 60);
ok('vítima levada para a área de resgate', s.resgatadas === 1 && s.pontos === 30, `resgatadas=${s.resgatadas} pontos=${s.pontos} fim=${s.fim} eventos=` + s.eventos.map(e => e.tipo).join(','));

// 6) ultrassom enxerga a vítima
const sv = new t.Sim(R(), cen, { vars: [], funcs: [], main: [] }, {});
ok('ultrassom detecta a vítima à frente', Math.abs(sv.dist('frente') - (50 - 20 - 2.5 - sv.g.ultra.frente.y)) < 1.5, 'lido ' + sv.dist('frente').toFixed(1));

// 7) colisão: modo registrar não falha e perde velocidade
const pc = { nome: 'p', cols: 4, rows: 3, celulas: {}, cenario: { partida: { x: 20, y: 45, graus: 90 }, paredes: true, obstaculos: [{ x: 70, y: 30, w: 10, h: 30 }], zona: null, vitimas: [] } };
s = t.rodar(R(), pc, { vars: [], funcs: [], main: [{ id: 'a', t: 'mover', f: { dir: 'frente' }, v: { forca: 60 } }, { id: 'b', t: 'esperar', f: {}, v: { s: 6 } }] }, { regras: { colisao: 'registrar' }, fisica: { modo: 'realista' } }, 8);
ok('colisão registrada sem falha', s.colisoes >= 1 && !s.falha, 'colisões=' + s.colisoes);
console.log(falhas ? falhas + ' falhas' : 'tudo certo');
