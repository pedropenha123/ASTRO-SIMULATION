const ctx = require('./contexto.mjs');
const A = ctx.Academia;
let falhas = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FALHA ') + m); if (!c) falhas++; };

// 1) exercícios: a solução passa, o modelo inicial não
for (const ex of A.EXERCICIOS) {
  const s = A.executarTestes(ex.solucao, ex), m = A.executarTestes(ex.modelo, ex);
  ok(!s.erro && s.aprovado, 'exercício ' + ex.id + ': solução passa ' + (s.erro || s.resultados.filter(r => !r.ok).map(r => JSON.stringify(r.args) + '→' + JSON.stringify(r.obtido)).join(' ')));
  ok(!m.erro && !m.aprovado, 'exercício ' + ex.id + ': modelo inicial não passa');
}
// erros do aluno
const ex0 = A.EXERCICIOS[0];
ok(A.executarTestes('function limitar( {', ex0).erro.startsWith('Erro de sintaxe'), 'sintaxe quebrada é reportada');
ok(A.executarTestes('const limitar = (x, a, b) => Math.max(a, Math.min(b, x));', ex0).aprovado, 'função em const/seta também vale');
ok(/Não achei/.test(A.executarTestes('function outra(){}', ex0).erro), 'função com outro nome é reportada');
const lacoInf = A.executarTestes('function limitar(x,a,b){ while(true){} }', ex0);
ok(lacoInf.resultados.every(r => !r.ok && /não termina/.test(r.erro)), 'laço infinito vira erro nos testes');

// 2) modelos em JavaScript rodando no simulador
const robo = ctx.core.CHASSIS.resgate.fazer();
function rodarModelo(id, pista, max = 120, opc = {}) {
  const m = A.MODELOS_JS.find(x => x.id === id);
  const cod = A.codigoDoModelo(m, robo);
  const sim = new ctx.Sim(JSON.parse(JSON.stringify(robo)), JSON.parse(JSON.stringify(pista === 'desvio' ? A.PISTA_DESVIO : ctx.core.PISTAS[pista])), { vars: [], funcs: [], main: [], js: cod }, opc);
  while (!sim.fim && !sim.falha && sim.t < max) sim.step(0.005);
  return sim;
}
const o = rodarModelo('obr', 'obr', 200);
ok(o.fim === 'chegada' && o.pontos === o.pontosMax, 'modelo OBR em JS na pista OBR: ' + o.fim + ' ' + o.pontos + '/' + o.pontosMax + ' t=' + o.t.toFixed(1) + ' erro=' + o.erroPrograma + ' falha=' + o.falha);
const pr = rodarModelo('prop', 'volta', 40, { regras: { tempoMax: 40 } });
ok(pr.voltas >= 2 && !pr.falha && !pr.erroPrograma, 'modelo proporcional dá voltas na volta simples: voltas=' + pr.voltas + ' falha=' + pr.falha);
const pid = rodarModelo('pid', 'volta', 40, { regras: { tempoMax: 40 } });
ok(pid.voltas >= 2 && !pid.falha && !pid.erroPrograma, 'modelo PID dá voltas na volta simples: voltas=' + pid.voltas + ' falha=' + pid.falha);
const q = rodarModelo('quadrado', 'resgate', 60);
ok(q.fim === 'programa' && !q.falha && !q.erroPrograma && q.colisoes === 0, 'quadrado na sala de resgate termina sem falha nem colisão: fim=' + q.fim + ' falha=' + q.falha + ' col=' + q.colisoes + ' pos=' + q.x.toFixed(1) + ',' + q.y.toFixed(1) + ' log=' + q.logs.slice(-1));
ok(Math.hypot(q.x - 14, q.y - 45) < 6, 'quadrado volta perto do ponto de partida (odometria): ' + Math.hypot(q.x - 14, q.y - 45).toFixed(1) + ' cm');
const po = rodarModelo('parar-obst', 'desvio', 60);
ok(po.fim === 'programa' && !po.falha && !po.erroPrograma, 'parar diante do obstáculo: fim=' + po.fim + ' falha=' + po.falha + ' erro=' + po.erroPrograma + ' col=' + po.colisoes);

// 3) desafios com o programa de blocos do exemplo OBR e com o modelo JS
const blocos = ctx.core.exemplo('obr', robo);
for (const d of A.DESAFIOS) {
  const r = A.avaliarDesafio(d, robo, blocos);
  console.log('\n[blocos obr] ' + d.id + ': ' + (r.erro || (r.aprovado ? 'APROVADO' : 'reprovado')) + ' ' + (r.criterios || []).map(c => (c.ok ? '✓' : '✗') + c.chave + '=' + c.medido).join(' | '));
}
const js = { vars: [], funcs: [], main: [], js: A.codigoDoModelo(A.MODELOS_JS.find(m => m.id === 'obr'), robo) };
const jsRes = { vars: [], funcs: [], main: [], js: A.codigoDoModelo(A.MODELOS_JS.find(m => m.id === 'resgate'), robo) };
for (const d of A.DESAFIOS) {
  const r = A.avaliarDesafio(d, robo, d.id === 'resgate' ? jsRes : js);
  console.log('\n[js ' + (d.id === 'resgate' ? 'resgate' : 'obr') + '] ' + d.id + ': ' + (r.erro || (r.aprovado ? 'APROVADO' : 'reprovado')) + ' ' + (r.criterios || []).map(c => (c.ok ? '✓' : '✗') + c.chave + '=' + c.medido).join(' | '));
}
// os desafios têm de ser resolvíveis: pelo menos uma das soluções de referência aprova cada um
for (const d of A.DESAFIOS) {
  const rs = [blocos, js, jsRes].map(p => A.avaliarDesafio(d, robo, p));
  ok(rs.some(r => r.aprovado), 'desafio ' + d.id + ' tem solução de referência que passa');
}
ok(!A.avaliarDesafio(A.DESAFIOS[0], robo, { vars: [], funcs: [], main: [] }).aprovado, 'programa vazio não passa em nenhum desafio de pista');
console.log(falhas ? '\n' + falhas + ' falha(s)' : '\ntudo ok');
process.exit(falhas ? 1 : 0);
